import { z } from 'zod';
import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { verifyRazorpaySignature, recordProcessedWebhook } from '@/lib/security/webhooks';
import { createServiceClient } from '@/lib/supabase/service';
import { logger } from '@/lib/logger';
import { sendSecurityAlert } from '@/lib/security/alerts';
import { rateLimitWebhook } from '@/lib/security/ratelimit';
import {
  normalizePlanId,
  calculateSubscriptionPrice,
  BillingCycle,
  type NormalizedPlanId,
} from '@/lib/plans';
import {
  sendCustomerWelcomeEmail,
  sendOwnerSubscriberAlert,
  sendPaymentFailedEmail,
  sendSubscriptionCancelledEmail,
} from '@/lib/billing-emails';

export const dynamic = 'force-dynamic';

const razorpayPaymentEntitySchema = z
  .object({
    id: z.string().optional(),
    order_id: z.string().optional(),
    amount: z.number().optional(),
    currency: z.string().optional(),
    status: z.string().optional(),
    method: z.string().optional(),
    email: z.string().optional(),
    contact: z.string().optional(),
    subscription_id: z.string().optional(),
    error_description: z.string().optional(),
    notes: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const razorpaySubscriptionEntitySchema = z
  .object({
    id: z.string().optional(),
    plan_id: z.string().optional(),
    status: z.string().optional(),
    customer_id: z.string().optional(),
    current_start: z.number().optional(),
    current_end: z.number().optional(),
    notes: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const razorpayRefundEntitySchema = z
  .object({
    id: z.string().optional(),
    payment_id: z.string().optional(),
    amount: z.number().optional(),
    currency: z.string().optional(),
    status: z.string().optional(),
    notes: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const razorpayWebhookPayloadSchema = z
  .object({
    id: z.string().max(255).optional(),
    entity: z.string().max(64).optional(),
    account_id: z.string().max(64).optional(),
    event: z.string().min(1).max(128),
    contains: z.array(z.string()).optional(),
    created_at: z.number().optional(),
    payload: z
      .object({
        payment: z.object({ entity: razorpayPaymentEntitySchema.optional() }).strict().optional(),
        subscription: z.object({ entity: razorpaySubscriptionEntitySchema.optional() }).strict().optional(),
        refund: z.object({ entity: razorpayRefundEntitySchema.optional() }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

type RazorpayWebhookPayload = z.infer<typeof razorpayWebhookPayloadSchema>;

export async function POST(request: NextRequest) {
  try {
    const clientIp =
      request.headers.get('x-real-ip')?.trim() ||
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      'unknown';

    const rl = await rateLimitWebhook('razorpay', clientIp);
    if (!rl.success) {
      return NextResponse.json(
        { error: 'Too many webhook requests' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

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

    const validation = razorpayWebhookPayloadSchema.safeParse(rawJson);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: 'Bad Request: Invalid webhook payload structure',
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const payload = validation.data;
    const eventType = payload.event || 'unknown';

    const headerEventId = request.headers.get('x-razorpay-event-id')?.trim();
    const eventId =
      headerEventId ||
      (typeof payload?.id === 'string' && payload.id.trim() ? payload.id.trim() : null) ||
      `rzp_sha256_${createHash('sha256').update(rawBody).digest('hex')}`;

    // 2. Replay Protection: Check if event was already processed
    const { isDuplicate } = await recordProcessedWebhook('razorpay', eventId, eventType, rawBody);
    if (isDuplicate) {
      return NextResponse.json({ status: 'duplicate_ignored' }, { status: 200 });
    }

    // 3. Process Verified Event with Service Role
    const supabase = createServiceClient();

    // --------------------------------------------------------------------------
    // A. DEAL INVOICE PAYMENT CAPTURE
    // --------------------------------------------------------------------------
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = payload.payload?.payment?.entity;
      const notes = paymentEntity?.notes || {};
      const invoiceId = typeof notes.invoice_id === 'string' ? notes.invoice_id.trim() : '';

      if (invoiceId) {
        const currency = typeof paymentEntity?.currency === 'string'
          ? paymentEntity.currency.toUpperCase()
          : '';
        const capturedAmount = Number(paymentEntity?.amount);

        if (currency !== 'INR' || !Number.isInteger(capturedAmount) || capturedAmount <= 0) {
          logger.warn('Rejected Razorpay invoice payment with invalid currency or amount', {
            invoiceId,
            paymentId: paymentEntity?.id,
            currency,
          });
          await sendSecurityAlert({
            type: 'PAYMENT_FAILURE',
            severity: 'HIGH',
            source: 'razorpay_webhook',
            details: {
              reason: 'invalid_invoice_payment_currency_or_amount',
              invoiceId,
              paymentId: paymentEntity?.id,
              currency,
              capturedAmount,
            },
            ip: clientIp,
          });
        } else {
          const { data: invoice } = await supabase
            .from('invoices')
            .select('id, status, total_paise')
            .eq('id', invoiceId)
            .maybeSingle();

          if (!invoice) {
            logger.warn('Razorpay webhook referenced unknown invoice', {
              invoiceId,
              paymentId: paymentEntity?.id,
            });
          } else if (invoice.status === 'cancelled') {
            logger.warn('Rejected Razorpay payment for cancelled invoice', {
              invoiceId,
              paymentId: paymentEntity?.id,
            });
            await sendSecurityAlert({
              type: 'PAYMENT_FAILURE',
              severity: 'HIGH',
              source: 'razorpay_webhook',
              details: {
                reason: 'payment_for_cancelled_invoice',
                invoiceId,
                paymentId: paymentEntity?.id,
              },
              ip: clientIp,
            });
          } else if (invoice.status === 'paid') {
            logger.info('Invoice already marked paid; skipping duplicate update', {
              invoiceId,
              paymentId: paymentEntity?.id,
            });
          } else if (capturedAmount < Number(invoice.total_paise)) {
            logger.warn('Rejected underpaid Razorpay capture for invoice', {
              invoiceId,
              paymentId: paymentEntity?.id,
              capturedAmount,
              expectedPaise: invoice.total_paise,
            });
            await sendSecurityAlert({
              type: 'PAYMENT_FAILURE',
              severity: 'HIGH',
              source: 'razorpay_webhook',
              details: {
                reason: 'underpaid_invoice_capture',
                invoiceId,
                paymentId: paymentEntity?.id,
                capturedAmount,
                expectedPaise: invoice.total_paise,
              },
              ip: clientIp,
            });
          } else {
            await supabase
              .from('invoices')
              .update({
                status: 'paid',
                updated_at: new Date().toISOString(),
              })
              .eq('id', invoiceId)
              .neq('status', 'cancelled');

            logger.info('Invoice reconciled via Razorpay webhook', {
              invoiceId,
              paymentId: paymentEntity?.id,
            });
          }
        }
      }
    }

    // --------------------------------------------------------------------------
    // B. SUBSCRIPTION LIFECYCLE MANAGEMENT
    // --------------------------------------------------------------------------
    const subEntity = payload.payload?.subscription?.entity;
    const paymentEntity = payload.payload?.payment?.entity;

    const subId = typeof subEntity?.id === 'string' ? subEntity.id.trim() : '';

    if (subEntity && subId) {
      const notes = subEntity.notes || {};
      const notesUserId = typeof notes.user_id === 'string' ? notes.user_id.trim() : '';

      const { data: pending } = await supabase
        .from('pending_checkout')
        .select('user_id, plan, billing_cycle, total_paise')
        .eq('subscription_id', subId)
        .maybeSingle();

      const { data: existingSub } = await supabase
        .from('subscriptions')
        .select('user_id, plan, billing_cycle')
        .eq('razorpay_subscription_id', subId)
        .maybeSingle();

      if (pending && notesUserId && notesUserId !== pending.user_id) {
        logger.warn('Rejected Razorpay subscription event with mismatched pending_checkout user', {
          subId,
          pendingUserId: pending.user_id,
          notesUserId,
        });
        await sendSecurityAlert({
          type: 'PAYMENT_FAILURE',
          severity: 'HIGH',
          source: 'razorpay_webhook',
          details: {
            reason: 'subscription_user_mismatch',
            subId,
          },
          ip: clientIp,
        });
        return NextResponse.json({ received: true });
      }

      const userId = pending?.user_id || existingSub?.user_id || notesUserId || undefined;
      const rawPlan = normalizePlanId(pending?.plan || existingSub?.plan || notes.plan || 'basic');
      const planId: 'basic' | 'pro' = rawPlan === 'pro' ? 'pro' : 'basic';
      const billingCycleSource =
        pending?.billing_cycle || existingSub?.billing_cycle || notes.billing_cycle;
      const billingCycle: BillingCycle = billingCycleSource === 'yearly' ? 'yearly' : 'monthly';

      const currentPeriodStart = subEntity.current_start
        ? new Date(subEntity.current_start * 1000).toISOString()
        : new Date().toISOString();

      const currentPeriodEnd = subEntity.current_end
        ? new Date(subEntity.current_end * 1000).toISOString()
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

      // --- EVENT: subscription.activated or subscription.charged ---
      if (
        eventType === 'subscription.activated' ||
        eventType === 'subscription.charged' ||
        eventType === 'subscription.authenticated'
      ) {
        if (userId) {
          const expectedMinPaise =
            pending?.total_paise ??
            calculateSubscriptionPrice(planId, billingCycle).totalAmountINR * 100;

          if (paymentEntity) {
            const subCurrency = typeof paymentEntity.currency === 'string'
              ? paymentEntity.currency.toUpperCase()
              : '';
            const subCapturedAmount = Number(paymentEntity.amount);
            if (
              subCurrency !== 'INR' ||
              !Number.isInteger(subCapturedAmount) ||
              subCapturedAmount < Number(expectedMinPaise)
            ) {
              logger.warn('Rejected Razorpay subscription activation with underpaid or invalid payment', {
                subId,
                userId,
                paymentId: paymentEntity.id,
                subCurrency,
                subCapturedAmount,
                expectedMinPaise,
              });
              await sendSecurityAlert({
                type: 'PAYMENT_FAILURE',
                severity: 'HIGH',
                source: 'razorpay_webhook',
                userId,
                details: {
                  reason: 'underpaid_or_invalid_subscription_payment',
                  subId,
                  paymentId: paymentEntity.id,
                  subCurrency,
                  subCapturedAmount,
                  expectedMinPaise,
                },
                ip: clientIp,
              });
              return NextResponse.json({ received: true });
            }
          }

          // 1. Authoritatively update creator tier in profiles
          await supabase
            .from('profiles')
            .update({
              plan: planId,
              updated_at: new Date().toISOString(),
            })
            .eq('id', userId);

          // 2. Upsert subscription record (onConflict: user_id supports plan upgrades/switches)
          await supabase.from('subscriptions').upsert(
            {
              user_id: userId,
              razorpay_subscription_id: subId,
              razorpay_plan_id: subEntity.plan_id || null,
              razorpay_customer_id: subEntity.customer_id || null,
              plan: planId,
              billing_cycle: billingCycle,
              status: 'active',
              current_period_start: currentPeriodStart,
              current_period_end: currentPeriodEnd,
              cancel_at_period_end: false,
              paused_at: null,
              latest_payment_id: paymentEntity?.id || null,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' }
          );

          // 2b. Record payment in payments ledger when payment entity is present
          if (paymentEntity?.id) {
            await supabase.from('subscription_payments').upsert(
              {
                user_id: userId,
                razorpay_payment_id: paymentEntity.id,
                razorpay_order_id: paymentEntity.order_id || null,
                razorpay_subscription_id: subId,
                plan_id: planId,
                amount_paise: Number(paymentEntity.amount) || expectedMinPaise,
                currency: (paymentEntity.currency || 'INR').toUpperCase(),
                payment_status: 'captured',
                subscription_status: 'active',
                billing_interval: billingCycle,
                webhook_event_id: eventId,
                paid_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'razorpay_payment_id' }
            );
          }

          // 3. Complete pending checkout session
          await supabase
            .from('pending_checkout')
            .update({
              status: 'completed',
              updated_at: new Date().toISOString(),
            })
            .eq('subscription_id', subId);

          // 4. Fetch billing profile for customer receipt & notifications
          const { data: billingProfile } = await supabase
            .from('billing_profiles')
            .select('*')
            .eq('user_id', userId)
            .maybeSingle();

          const customerEmail =
            billingProfile?.email || paymentEntity?.email || 'billing@paytrail.online';
          const customerName = billingProfile?.full_name || 'Creator';
          const amountPaise =
            paymentEntity?.amount ||
            pending?.total_paise ||
            calculateSubscriptionPrice(planId, billingCycle).totalAmountINR * 100;
          const paymentId = paymentEntity?.id || subId;

          const formattedRenewal = new Date(currentPeriodEnd).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });

          // Dispatches idempotent welcome email to customer
          await sendCustomerWelcomeEmail({
            customerName,
            customerEmail,
            planId,
            billingCycle,
            amountPaise,
            paymentId,
            subscriptionId: subId,
            nextRenewalDate: formattedRenewal,
          });

          // Dispatches alert to platform owner
          await sendOwnerSubscriberAlert({
            customerName,
            customerEmail,
            customerPhone: billingProfile?.phone || paymentEntity?.contact || 'N/A',
            businessName: billingProfile?.business_name,
            planId,
            billingCycle,
            amountPaise,
            paymentId,
            subscriptionId: subId,
            city: billingProfile?.city || 'Unknown',
            state: billingProfile?.state || 'Unknown',
            timestamp: new Date().toISOString(),
          });

          logger.info(`[Subscription] Activated & verified: ${planId} (${billingCycle})`, {
            userId,
            subId,
          });
        }
      }

      // --- EVENT: subscription.pending or subscription.halted ---
      else if (
        eventType === 'subscription.pending' ||
        eventType === 'subscription.halted'
      ) {
        if (userId) {
          await supabase
            .from('subscriptions')
            .update({
              status: eventType === 'subscription.halted' ? 'halted' : 'pending',
              updated_at: new Date().toISOString(),
            })
            .eq('razorpay_subscription_id', subId);

          logger.warn(`[Subscription] Status changed to ${eventType}`, { userId, subId });
        }
      }

      // --- EVENT: subscription.paused ---
      else if (eventType === 'subscription.paused') {
        if (userId) {
          await supabase
            .from('subscriptions')
            .update({
              status: 'paused',
              paused_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq('razorpay_subscription_id', subId);

          logger.info('[Subscription] Paused', { userId, subId });
        }
      }

      // --- EVENT: subscription.resumed ---
      else if (eventType === 'subscription.resumed') {
        if (userId) {
          await supabase
            .from('profiles')
            .update({
              plan: planId,
              updated_at: new Date().toISOString(),
            })
            .eq('id', userId);

          await supabase
            .from('subscriptions')
            .update({
              status: 'active',
              paused_at: null,
              current_period_start: currentPeriodStart,
              current_period_end: currentPeriodEnd,
              updated_at: new Date().toISOString(),
            })
            .eq('razorpay_subscription_id', subId);

          logger.info('[Subscription] Resumed', { userId, subId });
        }
      }

      // --- EVENT: subscription.cancelled or subscription.completed ---
      else if (
        eventType === 'subscription.cancelled' ||
        eventType === 'subscription.completed'
      ) {
        if (userId) {
          const now = new Date();
          const periodEnd = new Date(currentPeriodEnd);
          const hasRemainingPeriod = periodEnd > now;

          await supabase
            .from('subscriptions')
            .update({
              status: 'cancelled',
              cancel_at_period_end: hasRemainingPeriod,
              cancelled_at: now.toISOString(),
              updated_at: now.toISOString(),
            })
            .eq('razorpay_subscription_id', subId);

          // If the billing period has concluded, immediately downgrade profile to free
          if (!hasRemainingPeriod) {
            await supabase
              .from('profiles')
              .update({
                plan: 'free',
                updated_at: now.toISOString(),
              })
              .eq('id', userId);
          }

          const { data: billingProfile } = await supabase
            .from('billing_profiles')
            .select('email, full_name')
            .eq('user_id', userId)
            .maybeSingle();

          if (billingProfile) {
            await sendSubscriptionCancelledEmail({
              customerName: billingProfile.full_name,
              customerEmail: billingProfile.email,
              planId,
              effectiveEndDate: periodEnd.toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
              subscriptionId: subId,
            });
          }

          logger.info('[Subscription] Cancelled event processed', {
            userId,
            subId,
            hasRemainingPeriod,
          });
        }
      }
    }

    // --------------------------------------------------------------------------
    // C. PAYMENT FAILED ALERT & LEDGER RECORDING
    // --------------------------------------------------------------------------
    if (eventType === 'payment.failed') {
      const paymentEntity = payload.payload?.payment?.entity;
      const subId = paymentEntity?.subscription_id;
      const notesUserId =
        typeof paymentEntity?.notes?.user_id === 'string' ? paymentEntity.notes.user_id.trim() : '';

      if (subId) {
        const { data: sub } = await supabase
          .from('subscriptions')
          .select('user_id, plan, billing_cycle, status')
          .eq('razorpay_subscription_id', subId)
          .maybeSingle();

        const targetUserId = sub?.user_id || notesUserId;

        if (targetUserId && paymentEntity?.id) {
          await supabase.from('subscription_payments').upsert(
            {
              user_id: targetUserId,
              razorpay_payment_id: paymentEntity.id,
              razorpay_order_id: paymentEntity.order_id || null,
              razorpay_subscription_id: subId,
              plan_id: sub?.plan || null,
              amount_paise: Number(paymentEntity.amount) || 0,
              currency: (paymentEntity.currency || 'INR').toUpperCase(),
              payment_status: 'failed',
              subscription_status: sub?.status || null,
              billing_interval: sub?.billing_cycle || null,
              webhook_event_id: eventId,
              error_description: paymentEntity.error_description || 'Payment rejected',
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'razorpay_payment_id' }
          );
        }

        if (sub) {
          const { data: billingProfile } = await supabase
            .from('billing_profiles')
            .select('email, full_name')
            .eq('user_id', sub.user_id)
            .maybeSingle();

          const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online';

          if (billingProfile) {
            await sendPaymentFailedEmail({
              customerName: billingProfile.full_name,
              customerEmail: billingProfile.email,
              planId: sub.plan as NormalizedPlanId,
              subscriptionId: subId,
              retryUrl: `${appUrl}/settings/billing`,
            });
          }

          await sendSecurityAlert({
            type: 'PAYMENT_FAILURE',
            severity: 'MEDIUM',
            source: 'razorpay_webhook',
            details: {
              subscriptionId: subId,
              userId: sub.user_id,
              errorDescription: paymentEntity?.error_description || 'Payment rejected',
            },
          });
        }
      }
    }

    // --------------------------------------------------------------------------
    // D. REFUND PROCESSED
    // --------------------------------------------------------------------------
    if (eventType === 'refund.processed') {
      const refundEntity = payload.payload?.refund?.entity;
      const paymentId = typeof refundEntity?.payment_id === 'string' ? refundEntity.payment_id.trim() : '';

      if (paymentId) {
        await supabase
          .from('subscription_payments')
          .update({
            payment_status: 'refunded',
            refunded_at: new Date().toISOString(),
            webhook_event_id: eventId,
            updated_at: new Date().toISOString(),
          })
          .eq('razorpay_payment_id', paymentId);

        logger.info('[Payment] Refund processed and recorded', {
          paymentId,
          refundId: refundEntity?.id,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    logger.error('Exception processing Razorpay webhook', err);
    return NextResponse.json({ error: 'Webhook processing failure' }, { status: 500 });
  }
}
