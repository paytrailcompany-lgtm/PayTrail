import { z } from 'zod';
import { NextResponse, type NextRequest } from 'next/server';
import { verifyWhatsAppSignature, recordProcessedWebhook } from '@/lib/security/webhooks';
import { createServiceClient } from '@/lib/supabase/service';
import { logger } from '@/lib/logger';
import { sendSecurityAlert } from '@/lib/security/alerts';
import { rateLimitWebhook } from '@/lib/security/ratelimit';
import { processIncomingWhatsAppMessage } from '@/lib/whatsapp/message-handler';
import { whatsappHandshakeQuerySchema } from '@/lib/validations/common';
import type { WhatsAppReminderLogStatus, Database } from '@/lib/types/database';

export const dynamic = 'force-dynamic';

const whatsappStatusItemSchema = z
  .object({
    id: z.string(),
    status: z.enum(['sent', 'delivered', 'read', 'failed', 'queued']),
    errors: z
      .array(
        z
          .object({
            title: z.string().optional(),
            message: z.string().optional(),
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
    audio: z.object({ id: z.string(), mime_type: z.string().optional() }).optional(),
    voice: z.object({ id: z.string(), mime_type: z.string().optional() }).optional(),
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
                  .strict()
              )
              .optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

/**
 * GET: Meta Webhook Subscription Verification Handshake
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const queryValidation = whatsappHandshakeQuerySchema.safeParse(Object.fromEntries(searchParams.entries()));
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

  const configuredToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (!configuredToken) {
    logger.error('WHATSAPP_VERIFY_TOKEN not set in environment.');
    return new NextResponse('Configuration error', { status: 500 });
  }

  if (mode === 'subscribe' && token === configuredToken) {
    logger.info('WhatsApp webhook handshake verified successfully.');
    return new NextResponse(challenge, { status: 200 });
  }

  logger.warn('Unauthorized WhatsApp webhook subscription attempt.');
  return new NextResponse('Forbidden', { status: 403 });
}

/**
 * POST: Incoming Message Delivery & Read Receipts from Meta
 */
export async function POST(request: NextRequest) {
  try {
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
    const appSecret = process.env.WHATSAPP_APP_SECRET;

    if (!appSecret) {
      logger.error('WHATSAPP_APP_SECRET not configured. Rejecting request.');
      return NextResponse.json({ error: 'Endpoint unconfigured' }, { status: 500 });
    }

    // 1. Verify HMAC-SHA256 signature
    const isValid = verifyWhatsAppSignature(rawBody, signature, appSecret);
    if (!isValid) {
      await sendSecurityAlert({
        type: 'WEBHOOK_SIGNATURE_FAILURE',
        severity: 'HIGH',
        source: 'whatsapp_webhook',
        details: { hasSignature: Boolean(signature) },
        ip: clientIp,
      });
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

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

    // Extract entries
    const entries = payload.entry || [];
    const supabase = createServiceClient();

    for (const entry of entries) {
      const changes = entry.changes || [];
      for (const change of changes) {
        const value = change.value || {};
        const statuses = value.statuses || [];

        // 1. Process delivery & read receipts
        for (const status of statuses) {
          const messageId = status.id;
          const statusType = status.status; // 'sent' | 'delivered' | 'read' | 'failed'

          if (messageId && statusType) {
            // Replay protection per status transition
            const uniqueEventKey = `wa_status_${messageId}_${statusType}`;
            const { isDuplicate } = await recordProcessedWebhook(
              'whatsapp',
              uniqueEventKey,
              `status.${statusType}`,
              rawBody
            );

            if (isDuplicate) {
              continue;
            }

            // Update delivery status in whatsapp_messages ledger
            await supabase
              .from('whatsapp_messages')
              .update({
                status: statusType,
                updated_at: new Date().toISOString(),
              })
              .eq('message_id', messageId);

            // Update delivery status in whatsapp_reminder_logs ledger (Creator WABA Reminders)
            type LogUpdate = Database['public']['Tables']['whatsapp_reminder_logs']['Update'];
            const logUpdates: LogUpdate = {
              status: statusType as WhatsAppReminderLogStatus,
              updated_at: new Date().toISOString(),
            };
            if (statusType === 'sent') logUpdates.sent_at = new Date().toISOString();
            if (statusType === 'delivered') logUpdates.delivered_at = new Date().toISOString();
            if (statusType === 'read') logUpdates.read_at = new Date().toISOString();
            if (statusType === 'failed') {
              logUpdates.error_message =
                status.errors?.[0]?.title ||
                status.errors?.[0]?.message ||
                'Message delivery failed';
            }

            await supabase
              .from('whatsapp_reminder_logs')
              .update(logUpdates)
              .eq('meta_message_id', messageId);

            logger.info('WhatsApp message status updated', { messageId, status: statusType });
          }
        }

        // 2. Process incoming creator messages (Voice notes, Text briefs, Quick-replies)
        const messages = value.messages || [];
        for (const message of messages) {
          const messageId = message.id;
          if (messageId) {
            const uniqueMsgKey = `wa_msg_${messageId}`;
            const { isDuplicate } = await recordProcessedWebhook(
              'whatsapp',
              uniqueMsgKey,
              `incoming.${message.type}`,
              rawBody
            );

            if (isDuplicate) {
              logger.info('Duplicate WhatsApp incoming message skipped', { messageId });
              continue;
            }

            await processIncomingWhatsAppMessage(message);
          }
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error('Exception processing WhatsApp webhook', err);
    return NextResponse.json({ error: 'Webhook processing failure' }, { status: 500 });
  }
}

