import { z } from 'zod';
import { NextResponse, type NextRequest } from 'next/server';
import crypto from 'node:crypto';
import { verifyWhatsAppSignature, recordProcessedWebhook } from '@/lib/security/webhooks';
import { decryptWhatsAppSecret } from '@/lib/security/encryption';
import { createServiceClient } from '@/lib/supabase/service';
import { logger } from '@/lib/logger';
import { sendSecurityAlert } from '@/lib/security/alerts';
import { rateLimitWebhook } from '@/lib/security/ratelimit';
import { whatsappHandshakeQuerySchema } from '@/lib/validations/common';
import { hashIdentifierForSuppression } from '@/lib/dpdp/hashing';
import { getWhatsAppProvider } from '@/lib/whatsapp/providers';
import type { WhatsAppReminderLogStatus, Database } from '@/lib/types/database';

export const dynamic = 'force-dynamic';

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function safeCompare(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function normalizePhoneNumber(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  return digits.startsWith('+') ? digits : `+${digits}`;
}

const whatsappStatusItemSchema = z
  .object({
    id: z.string(),
    status: z.enum(['sent', 'delivered', 'read', 'failed', 'queued']),
    timestamp: z.string().optional(),
    recipient_id: z.string().optional(),
    errors: z
      .array(
        z
          .object({
            code: z.number().optional(),
            title: z.string().optional(),
            message: z.string().optional(),
            error_data: z.record(z.string(), z.unknown()).optional(),
          })
          .passthrough()
      )
      .optional(),
  })
  .passthrough();

const whatsappMessageItemSchema = z
  .object({
    from: z.string(),
    id: z.string(),
    timestamp: z.string(),
    type: z.string(),
    text: z.object({ body: z.string() }).optional(),
    interactive: z
      .object({
        type: z.string(),
        button_reply: z.object({ id: z.string(), title: z.string() }).optional(),
      })
      .optional(),
  })
  .passthrough();

const whatsappWebhookChangeValueSchema = z
  .object({
    messaging_product: z.string().optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
    contacts: z.array(z.record(z.string(), z.unknown())).optional(),
    statuses: z.array(whatsappStatusItemSchema).optional(),
    messages: z.array(whatsappMessageItemSchema).optional(),
  })
  .passthrough();

const whatsappWebhookPayloadSchema = z
  .object({
    object: z.string().min(1).max(64),
    entry: z
      .array(
        z
          .object({
            id: z.string(),
            changes: z
              .array(
                z
                  .object({
                    value: whatsappWebhookChangeValueSchema.optional(),
                    field: z.string(),
                  })
                  .passthrough()
              )
              .optional(),
          })
          .passthrough()
      )
      .optional(),
  })
  .passthrough();

/**
 * GET: Meta Webhook Subscription Verification Handshake for Per-Connection Webhooks.
 * Meta calls this endpoint with hub.mode, hub.verify_token, and hub.challenge.
 * We verify the verify_token against the specific connection's stored token using constant-time comparison.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ connectionId: string }> }
) {
  const { connectionId } = await params;

  if (!uuidRegex.test(connectionId)) {
    return NextResponse.json({ error: 'Invalid connectionId format' }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const queryValidation = whatsappHandshakeQuerySchema.safeParse(
    Object.fromEntries(searchParams.entries())
  );

  if (!queryValidation.success) {
    return NextResponse.json(
      {
        error: 'Bad Request: Invalid webhook handshake query parameters',
        details: queryValidation.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const mode = queryValidation.data['hub.mode'];
  const token = queryValidation.data['hub.verify_token'];
  const challenge = queryValidation.data['hub.challenge'];

  if (mode !== 'subscribe') {
    return new NextResponse('Forbidden', { status: 403 });
  }

  const supabase = createServiceClient();
  const { data: secretRow, error } = await supabase
    .from('whatsapp_connection_secrets')
    .select('webhook_verify_token, connection_id')
    .eq('connection_id', connectionId)
    .maybeSingle();

  if (error || !secretRow?.webhook_verify_token) {
    logger.warn('WhatsApp BYO webhook handshake failed: connection secret not found', {
      connectionId,
    });
    return new NextResponse('Forbidden', { status: 403 });
  }

  const isMatch = safeCompare(token, secretRow.webhook_verify_token);
  if (!isMatch) {
    logger.warn('WhatsApp BYO webhook handshake token mismatch', { connectionId });
    return new NextResponse('Forbidden', { status: 403 });
  }

  // Update last_webhook_at timestamp and mark connection as active/verified
  const nowIso = new Date().toISOString();
  await supabase
    .from('whatsapp_connections')
    .update({
      last_webhook_at: nowIso,
      last_error: null,
      updated_at: nowIso,
    })
    .eq('id', connectionId);

  logger.info('WhatsApp BYO webhook handshake verified successfully', { connectionId });
  return new NextResponse(challenge, {
    status: 200,
    headers: { 'Content-Type': 'text/plain' },
  });
}

/**
 * POST: Incoming Message Delivery Receipts, Read Receipts, and Opt-out messages from Meta.
 * Verifies X-Hub-Signature-256 using creator's decrypted App Secret.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ connectionId: string }> }
) {
  try {
    const { connectionId } = await params;

    if (!uuidRegex.test(connectionId)) {
      return NextResponse.json({ error: 'Invalid connectionId format' }, { status: 400 });
    }

    const clientIp =
      request.headers.get('x-real-ip')?.trim() ||
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      'unknown';

    const rl = await rateLimitWebhook('whatsapp', clientIp);
    if (!rl.success) {
      return NextResponse.json(
        { error: 'Too many webhook requests' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

    const rawBody = await request.text();
    const signature = request.headers.get('x-hub-signature-256');

    const supabase = createServiceClient();

    // 1. Fetch connection metadata
    const { data: conn } = await supabase
      .from('whatsapp_connections')
      .select('id, user_id, status, phone_number_id, waba_id, display_phone_number')
      .eq('id', connectionId)
      .maybeSingle();

    if (!conn || conn.status === 'disconnected') {
      return NextResponse.json(
        { error: 'WhatsApp connection not found or inactive' },
        { status: 404 }
      );
    }

    // 2. Fetch connection secrets
    const { data: secretRow } = await supabase
      .from('whatsapp_connection_secrets')
      .select('encrypted_app_secret, encrypted_access_token')
      .eq('connection_id', connectionId)
      .maybeSingle();

    // 3. Signature verification (if app secret is configured on this connection)
    if (secretRow?.encrypted_app_secret) {
      let appSecret: string;
      try {
        appSecret = decryptWhatsAppSecret(secretRow.encrypted_app_secret);
      } catch (err) {
        logger.error('Failed decrypting app secret for webhook signature verification', {
          connectionId,
          error: err instanceof Error ? err.message : 'Decryption error',
        });
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
      }

      const isValid = verifyWhatsAppSignature(rawBody, signature, appSecret);
      if (!isValid) {
        await sendSecurityAlert({
          type: 'WEBHOOK_SIGNATURE_FAILURE',
          severity: 'HIGH',
          source: 'whatsapp_byo_webhook',
          details: { connectionId, hasSignature: Boolean(signature) },
          ip: clientIp,
        });

        await supabase
          .from('whatsapp_connections')
          .update({
            last_error: 'Invalid webhook HMAC signature',
            updated_at: new Date().toISOString(),
          })
          .eq('id', connectionId);

        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
      }
    }

    // 4. Parse payload
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const payloadValidation = whatsappWebhookPayloadSchema.safeParse(rawJson);
    if (!payloadValidation.success) {
      return NextResponse.json(
        {
          error: 'Bad Request: Invalid webhook payload structure',
          details: payloadValidation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const payload = payloadValidation.data;

    // 5. Update connection last_webhook_at
    const nowIso = new Date().toISOString();
    await supabase
      .from('whatsapp_connections')
      .update({
        last_webhook_at: nowIso,
        last_error: null,
        updated_at: nowIso,
      })
      .eq('id', connectionId);

    // 6. Process Entries
    const entries = payload.entry || [];
    for (const entry of entries) {
      const changes = entry.changes || [];
      for (const change of changes) {
        const value = change.value || {};
        const statuses = value.statuses || [];

        // Process Delivery & Read Receipts
        for (const status of statuses) {
          const messageId = status.id;
          const statusType = status.status;

          if (messageId && statusType) {
            const uniqueEventKey = `wa_byo_st_${connectionId}_${messageId}_${statusType}`;
            const { isDuplicate } = await recordProcessedWebhook(
              'whatsapp',
              uniqueEventKey,
              `status.${statusType}`,
              rawBody
            );

            if (isDuplicate) {
              continue;
            }

            type LogUpdate = Database['public']['Tables']['whatsapp_reminder_logs']['Update'];
            const logUpdates: LogUpdate = {
              status: statusType as WhatsAppReminderLogStatus,
              updated_at: nowIso,
            };

            if (statusType === 'sent') logUpdates.sent_at = nowIso;
            if (statusType === 'delivered') logUpdates.delivered_at = nowIso;
            if (statusType === 'read') logUpdates.read_at = nowIso;
            if (statusType === 'failed') {
              const firstError = status.errors?.[0];
              logUpdates.error_message =
                firstError?.message ||
                firstError?.title ||
                `Delivery failed (code: ${firstError?.code || 'unknown'})`;
            }

            await supabase
              .from('whatsapp_reminder_logs')
              .update(logUpdates)
              .eq('meta_message_id', messageId);

            logger.info('WhatsApp BYO reminder status updated', {
              connectionId,
              messageId,
              status: statusType,
            });
          }
        }

        // Process Incoming Messages (STOP / START / Opt-out & Inbound Replies)
        const messages = value.messages || [];
        for (const message of messages) {
          const messageId = message.id;
          if (!messageId) continue;

          const uniqueMsgKey = `wa_byo_msg_${connectionId}_${messageId}`;
          const { isDuplicate } = await recordProcessedWebhook(
            'whatsapp',
            uniqueMsgKey,
            `incoming.${message.type}`,
            rawBody
          );

          if (isDuplicate) {
            logger.info('Duplicate WhatsApp BYO incoming message skipped', { messageId });
            continue;
          }

          const rawText =
            message.text?.body ||
            message.interactive?.button_reply?.title ||
            message.interactive?.button_reply?.id ||
            '';

          const command = rawText.trim().toUpperCase();
          const senderPhone = normalizePhoneNumber(message.from);

          // A. STOP Opt-Out Handler
          if (['STOP', 'UNSUBSCRIBE', 'CANCEL', 'OPT OUT', 'OPTOUT'].includes(command)) {
            const phoneHash = hashIdentifierForSuppression(senderPhone);

            // 1. Upsert into global suppression list
            await supabase.from('global_suppression_list').upsert(
              {
                identifier_hash: phoneHash,
                identifier_type: 'phone',
                reason: 'user_opt_out',
                source: 'whatsapp_stop',
                suppressed_at: nowIso,
              },
              { onConflict: 'identifier_hash' }
            );

            // 2. Mark matching creator contacts as opted-out
            try {
              await supabase
                .from('contacts')
                .update({
                  is_opted_out: true,
                  opted_out_at: nowIso,
                  opt_out_reason: 'whatsapp_stop',
                  opt_out_channel: 'whatsapp_stop',
                  updated_at: nowIso,
                })
                .eq('user_id', conn.user_id)
                .eq('phone', senderPhone);
            } catch (err) {
              logger.error('Failed updating contact opt-out status on STOP', { err });
            }

            // 3. Auto-reply confirmation via creator's WABA
            if (secretRow?.encrypted_access_token && conn.phone_number_id) {
              try {
                const token = decryptWhatsAppSecret(secretRow.encrypted_access_token);
                const provider = getWhatsAppProvider();
                if (provider.sendTextMessage) {
                  await provider.sendTextMessage(
                    {
                      phoneNumberId: conn.phone_number_id,
                      accessToken: token,
                    },
                    {
                      to: senderPhone,
                      text: 'You have been unsubscribed from WhatsApp payment reminders from this creator. To opt back in, reply START.',
                    }
                  );
                }
              } catch (err) {
                logger.error('Failed sending STOP acknowledgement message', { err });
              }
            }

            logger.info('Contact opted out of WhatsApp reminders via STOP', {
              connectionId,
              userId: conn.user_id,
            });
            continue;
          }

          // B. START Opt-In Handler
          if (command === 'START') {
            const phoneHash = hashIdentifierForSuppression(senderPhone);

            // 1. Remove from global suppression list
            await supabase
              .from('global_suppression_list')
              .delete()
              .eq('identifier_hash', phoneHash);

            // 2. Restore contact opt-in status
            try {
              await supabase
                .from('contacts')
                .update({
                  is_opted_out: false,
                  opted_out_at: null,
                  opt_out_reason: null,
                  opt_out_channel: null,
                  updated_at: nowIso,
                })
                .eq('user_id', conn.user_id)
                .eq('phone', senderPhone);
            } catch (err) {
              logger.error('Failed restoring contact opt-in status on START', { err });
            }

            // 3. Auto-reply confirmation via creator's WABA
            if (secretRow?.encrypted_access_token && conn.phone_number_id) {
              try {
                const token = decryptWhatsAppSecret(secretRow.encrypted_access_token);
                const provider = getWhatsAppProvider();
                if (provider.sendTextMessage) {
                  await provider.sendTextMessage(
                    {
                      phoneNumberId: conn.phone_number_id,
                      accessToken: token,
                    },
                    {
                      to: senderPhone,
                      text: 'You have re-subscribed to WhatsApp payment reminders from this creator.',
                    }
                  );
                }
              } catch (err) {
                logger.error('Failed sending START acknowledgement message', { err });
              }
            }

            logger.info('Contact opted back into WhatsApp reminders via START', {
              connectionId,
              userId: conn.user_id,
            });
            continue;
          }

          // C. General Inbound Message logging
          logger.info('Received inbound message on BYO WhatsApp connection', {
            connectionId,
            type: message.type,
          });
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error('Exception processing WhatsApp BYO webhook', err);
    return NextResponse.json({ error: 'Webhook processing failure' }, { status: 500 });
  }
}
