import { NextResponse, type NextRequest } from 'next/server';
import { verifyRazorpaySignature, recordProcessedWebhook } from '@/lib/security/webhooks';
import { createServiceClient } from '@/lib/supabase/service';
import { logger } from '@/lib/logger';
import { sendSecurityAlert } from '@/lib/security/alerts';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature');
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!secret) {
      logger.error('RAZORPAY_WEBHOOK_SECRET is not configured. Webhook rejected for security.');
      return NextResponse.json({ error: 'Webhook endpoint not configured' }, { status: 500 });
    }

    // 1. Verify HMAC-SHA256 signature with constant-time equality
    const isValid = verifyRazorpaySignature(rawBody, signature, secret);
    if (!isValid) {
      await sendSecurityAlert({
        type: 'WEBHOOK_SIGNATURE_FAILURE',
        severity: 'HIGH',
        source: 'razorpay_webhook',
        details: { hasSignature: Boolean(signature) },
        ip: request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown',
      });
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const eventType = payload.event || 'unknown';
    const eventId = payload.id || `rzp_event_${payload.created_at || Date.now()}`;

    // 2. Replay Protection: Check if event was already processed
    const { isDuplicate } = await recordProcessedWebhook('razorpay', eventId, eventType, rawBody);
    if (isDuplicate) {
      return NextResponse.json({ status: 'duplicate_ignored' }, { status: 200 });
    }

    // 3. Process Verified Event
    const supabase = createServiceClient();

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = payload.payload?.payment?.entity;
      const notes = paymentEntity?.notes || {};
      const invoiceId = notes.invoice_id;

      if (invoiceId) {
        // Mark corresponding invoice as paid
        await supabase
          .from('invoices')
          .update({
            status: 'paid',
            updated_at: new Date().toISOString(),
          })
          .eq('id', invoiceId);

        logger.info('Invoice reconciled via Razorpay webhook', { invoiceId, paymentId: paymentEntity?.id });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    logger.error('Exception processing Razorpay webhook', err);
    return NextResponse.json({ error: 'Webhook processing failure' }, { status: 500 });
  }
}

