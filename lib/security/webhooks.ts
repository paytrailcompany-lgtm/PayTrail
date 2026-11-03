import 'server-only';
import crypto from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { logger } from '@/lib/logger';

/**
 * Constant-time string equality comparison to prevent timing attacks
 */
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

/**
 * Verifies Razorpay webhook HMAC-SHA256 signature
 */
export function verifyRazorpaySignature(
  rawBody: string,
  signature: string | null | undefined,
  secret: string | null | undefined
): boolean {
  if (!rawBody || !signature || !secret) {
    return false;
  }

  try {
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    return safeCompare(signature, expectedSignature);
  } catch (err) {
    logger.error('Error verifying Razorpay webhook signature', err);
    return false;
  }
}

/**
 * Verifies WhatsApp Cloud API (Meta) webhook signature from `x-hub-signature-256`
 */
export function verifyWhatsAppSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  appSecret: string | null | undefined
): boolean {
  if (!rawBody || !signatureHeader || !appSecret) {
    return false;
  }

  try {
    const signature = signatureHeader.startsWith('sha256=')
      ? signatureHeader.slice('sha256='.length)
      : signatureHeader;

    const expectedSignature = crypto
      .createHmac('sha256', appSecret)
      .update(rawBody)
      .digest('hex');

    return safeCompare(signature, expectedSignature);
  } catch (err) {
    logger.error('Error verifying WhatsApp webhook signature', err);
    return false;
  }
}

/**
 * Records processed webhook ID to guarantee idempotency and reject replay attacks.
 * Uses atomic insert against UNIQUE (provider, webhook_id).
 */
export async function recordProcessedWebhook(
  provider: 'razorpay' | 'whatsapp',
  webhookId: string,
  eventType: string,
  rawBody: string
): Promise<{ isDuplicate: boolean; error?: string }> {
  if (!webhookId) {
    return { isDuplicate: false, error: 'Missing webhook ID' };
  }

  try {
    const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');
    const supabase = createServiceClient();

    const { error } = await supabase.from('processed_webhooks').insert({
      provider,
      webhook_id: webhookId,
      event_type: eventType,
      payload_hash: payloadHash,
    });

    if (error) {
      // Postgres error code 23505 = unique_violation
      if (error.code === '23505' || error.message.includes('unique') || error.message.includes('uq_webhook_provider_id')) {
        logger.warn(`Duplicate webhook intercepted and rejected [Replay Guard]`, {
          provider,
          webhookId,
          eventType,
        });
        return { isDuplicate: true };
      }

      logger.error('Database error recording processed webhook', error, { provider, webhookId });
      // If table doesn't exist yet in development, fail-safe gracefully
      return { isDuplicate: false, error: error.message };
    }

    return { isDuplicate: false };
  } catch (err) {
    logger.error('Exception in recordProcessedWebhook', err, { provider, webhookId });
    return { isDuplicate: false };
  }
}

