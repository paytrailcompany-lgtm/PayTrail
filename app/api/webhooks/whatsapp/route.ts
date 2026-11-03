import { NextResponse, type NextRequest } from 'next/server';
import { verifyWhatsAppSignature, recordProcessedWebhook } from '@/lib/security/webhooks';
import { createServiceClient } from '@/lib/supabase/service';
import { logger } from '@/lib/logger';
import { sendSecurityAlert } from '@/lib/security/alerts';

export const dynamic = 'force-dynamic';

/**
 * GET: Meta Webhook Subscription Verification Handshake
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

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
        ip: request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown',
      });
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);

    // Extract entries
    const entries = payload.entry || [];
    const supabase = createServiceClient();

    for (const entry of entries) {
      const changes = entry.changes || [];
      for (const change of changes) {
        const value = change.value || {};
        const statuses = value.statuses || [];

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

            logger.info('WhatsApp message status updated', { messageId, status: statusType });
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

