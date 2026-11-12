import 'server-only';
import { Resend } from 'resend';
import { PRICING_PLANS, NormalizedPlanId, BillingCycle } from '@/lib/plans';
import { createServiceClient } from '@/lib/supabase/service';
import { escapeHtml } from '@/lib/security/sanitize';
import { logger } from '@/lib/logger';
import { siteConfig } from '@/lib/site-config';

export interface CustomerWelcomeEmailParams {
  customerName: string;
  customerEmail: string;
  planId: NormalizedPlanId;
  billingCycle: BillingCycle;
  amountPaise: number;
  paymentId: string;
  subscriptionId: string;
  nextRenewalDate: string;
}

export interface OwnerSubscriberAlertParams {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  businessName?: string;
  planId: NormalizedPlanId;
  billingCycle: BillingCycle;
  amountPaise: number;
  paymentId: string;
  subscriptionId: string;
  city: string;
  state: string;
  timestamp: string;
}

export interface PaymentFailedEmailParams {
  customerName: string;
  customerEmail: string;
  planId: NormalizedPlanId;
  subscriptionId: string;
  retryUrl: string;
}

export interface SubscriptionCancelledEmailParams {
  customerName: string;
  customerEmail: string;
  planId: NormalizedPlanId;
  effectiveEndDate: string;
  subscriptionId: string;
}

export interface EmailDispatchResult {
  success: boolean;
  messageId?: string;
  isMock?: boolean;
  error?: string;
}

/**
 * Checks if email with idempotency key was already dispatched
 */
async function isEmailAlreadyDispatched(idempotencyKey: string): Promise<boolean> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from('email_log')
    .select('id, status')
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle();

  return data?.status === 'sent';
}

/**
 * Records dispatched email to email_log ledger
 */
async function recordEmailDispatch(params: {
  idempotencyKey: string;
  recipientEmail: string;
  template: string;
  subject: string;
  resendMessageId?: string;
  status: 'sent' | 'failed' | 'mock';
  errorMessage?: string;
}): Promise<void> {
  const supabase = createServiceClient();
  await supabase.from('email_log').upsert(
    {
      idempotency_key: params.idempotencyKey,
      recipient_email: params.recipientEmail,
      template: params.template,
      subject: params.subject,
      resend_message_id: params.resendMessageId || null,
      status: params.status,
      error_message: params.errorMessage || null,
    },
    { onConflict: 'idempotency_key' }
  );
}

/**
 * Dispatches a customer welcome & payment receipt email upon confirmed subscription activation
 */
export async function sendCustomerWelcomeEmail(
  params: CustomerWelcomeEmailParams
): Promise<EmailDispatchResult> {
  const idempotencyKey = `welcome_${params.subscriptionId}`;
  if (await isEmailAlreadyDispatched(idempotencyKey)) {
    logger.info('[Email] Customer welcome already dispatched; skipping', { idempotencyKey });
    return { success: true, isMock: false };
  }

  const plan = PRICING_PLANS[params.planId];
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online';
  const amountRupees = (params.amountPaise / 100).toLocaleString('en-IN');
  const safeName = escapeHtml(params.customerName);
  const safePlan = escapeHtml(plan.name);
  const safeCycle = params.billingCycle === 'yearly' ? 'Annual (Yearly)' : 'Monthly';

  const subject = `Welcome to PayTrail ${plan.name}`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #0A0A0A; color: #F2EFEA; margin: 0; padding: 24px 12px; line-height: 1.5;">
  <div style="max-width: 580px; margin: 0 auto; background-color: #141414; border: 2px solid #262626; border-radius: 16px; overflow: hidden; box-shadow: 0 8px 30px rgba(0,0,0,0.6);">
    <!-- Brand Header -->
    <div style="padding: 24px 32px; border-bottom: 2px solid #262626; background-color: #1A1A1A; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: #FF5A1F; font-family: monospace;">PAYTRAIL CREATOR FINANCE</div>
        <div style="font-size: 20px; font-weight: 900; color: #FFFFFF; margin-top: 2px;">Welcome to ${safePlan}</div>
      </div>
    </div>

    <!-- Body -->
    <div style="padding: 32px;">
      <p style="font-size: 15px; color: #F2EFEA; margin-top: 0;">Hi ${safeName},</p>
      <p style="font-size: 14px; color: #A3A3A3; line-height: 1.6;">
        Thank you for subscribing to PayTrail. Your <strong>${safePlan} Plan</strong> is now active.
      </p>

      <!-- Payment Summary Box -->
      <div style="background-color: #0A0A0A; border: 2px solid #262626; border-radius: 12px; padding: 20px; margin: 24px 0;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #737373; font-family: monospace; margin-bottom: 12px;">Payment Receipt Summary</div>
        <div style="display: flex; justify-content: space-between; font-size: 13px; padding: 6px 0; border-bottom: 1px solid #1F1F1F;">
          <span style="color: #737373;">Plan & Cycle:</span>
          <span style="font-weight: 700; color: #FFFFFF;">${safePlan} &bull; ${safeCycle}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 13px; padding: 6px 0; border-bottom: 1px solid #1F1F1F;">
          <span style="color: #737373;">Amount Paid:</span>
          <span style="font-weight: 700; color: #FF5A1F;">₹${amountRupees}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 13px; padding: 6px 0; border-bottom: 1px solid #1F1F1F;">
          <span style="color: #737373;">Payment Reference:</span>
          <span style="font-family: monospace; color: #A3A3A3;">${escapeHtml(params.paymentId)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 13px; padding: 6px 0;">
          <span style="color: #737373;">Next Renewal Date:</span>
          <span style="color: #FFFFFF;">${escapeHtml(params.nextRenewalDate)}</span>
        </div>
      </div>

      <!-- Quick Start Steps -->
      <div style="margin: 28px 0;">
        <div style="font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #FFFFFF; font-family: monospace; margin-bottom: 14px;">3 Quick-Start Steps:</div>
        <ol style="padding-left: 20px; margin: 0; font-size: 13px; color: #D4D4D4; line-height: 1.8;">
          <li><strong>Log your active brand deals:</strong> Track milestones, deliverables, and payment terms in one clean timeline.</li>
          <li><strong>Generate a GST/TDS tax invoice:</strong> Auto-split 18% GST and attach instant scan-to-pay dynamic UPI QR codes.</li>
          <li><strong>Turn on automated reminders:</strong> Connect WhatsApp Business in Settings or let PayTrail dispatch professional email reminders to brand finance contacts.</li>
        </ol>
      </div>

      <!-- CTA Buttons -->
      <div style="margin: 32px 0 20px 0; text-align: center;">
        <a href="${appUrl}/dashboard" style="display: inline-block; background-color: #FF5A1F; color: #FFFFFF; font-weight: 800; font-size: 13px; padding: 12px 24px; border-radius: 8px; text-decoration: none; border: 2px solid #000000; box-shadow: 0 4px 0 #000000; margin-right: 8px;">Go to Dashboard &rarr;</a>
        <a href="${appUrl}/studio" style="display: inline-block; background-color: #1F1F1F; color: #F2EFEA; font-weight: 700; font-size: 13px; padding: 12px 24px; border-radius: 8px; text-decoration: none; border: 2px solid #333333;">Open Viral Studio</a>
      </div>

      <!-- Footer Info -->
      <div style="font-size: 11px; color: #737373; margin-top: 32px; border-top: 1px solid #262626; padding-top: 16px; line-height: 1.6;">
        <p style="margin: 0 0 4px;">
          Manage your plan, payment methods, and billing details anytime at <a href="${appUrl}/settings/billing" style="color: #FF5A1F; text-decoration: none;">Account Settings &rarr; Billing</a>. Subscriptions renew automatically until cancelled.
        </p>
        <p style="margin: 0; color: #555555;">
          ${escapeHtml(siteConfig.businessName)} &bull; Support: <a href="mailto:${escapeHtml(siteConfig.supportEmail)}" style="color: #888888;">${escapeHtml(siteConfig.supportEmail)}</a> &bull; ${escapeHtml(siteConfig.supportHours)}
        </p>
      </div>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
Welcome to PayTrail ${plan.name}

Hi ${params.customerName},

Thank you for subscribing to PayTrail. Your ${plan.name} Plan is now active.

Payment Receipt Summary:
- Plan: ${plan.name} (${safeCycle})
- Amount Paid: ₹${amountRupees}
- Payment Reference: ${params.paymentId}
- Next Renewal Date: ${params.nextRenewalDate}

3 Quick-Start Steps:
1. Log your active brand deals: ${appUrl}/deals/new
2. Generate a GST/TDS tax invoice: ${appUrl}/invoices/new
3. Turn on automated reminders: ${appUrl}/settings/integrations/whatsapp

Dashboard: ${appUrl}/dashboard
Viral Studio: ${appUrl}/studio
Manage subscription: ${appUrl}/settings/billing

Questions or need assistance? Contact support: ${siteConfig.supportEmail || 'support'}
Support Hours: ${siteConfig.supportHours}
${siteConfig.businessName}
  `.trim();

  return dispatchEmail({
    to: params.customerEmail,
    subject,
    html,
    text,
    template: 'customer_welcome',
    idempotencyKey,
  });
}

/**
 * Dispatches an internal notification to the platform owner when a new subscriber signs up
 */
export async function sendOwnerSubscriberAlert(
  params: OwnerSubscriberAlertParams
): Promise<EmailDispatchResult> {
  const ownerEmail = process.env.OWNER_NOTIFY_EMAIL || process.env.OWNER_EMAIL;
  if (!ownerEmail) {
    logger.warn('[Email] OWNER_NOTIFY_EMAIL not configured; skipping owner alert');
    return { success: false, error: 'OWNER_NOTIFY_EMAIL not set' };
  }

  const idempotencyKey = `owner_alert_${params.subscriptionId}`;
  if (await isEmailAlreadyDispatched(idempotencyKey)) {
    return { success: true };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online';
  const plan = PRICING_PLANS[params.planId];
  const amountRupees = (params.amountPaise / 100).toLocaleString('en-IN');
  const subject = `[New Subscriber] ${params.customerName} - PayTrail ${plan.name} (₹${amountRupees})`;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: monospace; background-color: #0A0A0A; color: #F2EFEA; padding: 20px;">
  <div style="max-width: 500px; margin: 0 auto; background-color: #141414; border: 2px solid #FF5A1F; border-radius: 8px; padding: 24px;">
    <h3 style="color: #FF5A1F; margin-top: 0;">🎉 New Paid Subscriber Alert</h3>
    <table style="width: 100%; font-size: 12px; color: #F2EFEA; border-collapse: collapse;">
      <tr><td style="color: #737373; padding: 4px 0;">Customer:</td><td style="font-weight: bold;">${escapeHtml(params.customerName)}</td></tr>
      <tr><td style="color: #737373; padding: 4px 0;">Email:</td><td>${escapeHtml(params.customerEmail)}</td></tr>
      <tr><td style="color: #737373; padding: 4px 0;">Phone:</td><td>${escapeHtml(params.customerPhone)}</td></tr>
      <tr><td style="color: #737373; padding: 4px 0;">Business:</td><td>${escapeHtml(params.businessName || 'Individual')}</td></tr>
      <tr><td style="color: #737373; padding: 4px 0;">Plan & Cycle:</td><td style="color: #FF5A1F; font-weight: bold;">${escapeHtml(plan.name)} (${escapeHtml(params.billingCycle)})</td></tr>
      <tr><td style="color: #737373; padding: 4px 0;">Amount Paid:</td><td>₹${amountRupees}</td></tr>
      <tr><td style="color: #737373; padding: 4px 0;">Razorpay Payment:</td><td>${escapeHtml(params.paymentId)}</td></tr>
      <tr><td style="color: #737373; padding: 4px 0;">Subscription ID:</td><td>${escapeHtml(params.subscriptionId)}</td></tr>
      <tr><td style="color: #737373; padding: 4px 0;">Location:</td><td>${escapeHtml(params.city)}, ${escapeHtml(params.state)}</td></tr>
      <tr><td style="color: #737373; padding: 4px 0;">Timestamp:</td><td>${escapeHtml(params.timestamp)}</td></tr>
    </table>
    <div style="margin-top: 20px; font-size: 11px; color: #737373;">
      <a href="${appUrl}/admin/users" style="color: #FF5A1F;">Open Admin Panel &rarr;</a>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
New Subscriber Alert:
- Customer: ${params.customerName} (${params.customerEmail})
- Phone: ${params.customerPhone}
- Business: ${params.businessName || 'Individual'}
- Plan: ${plan.name} (${params.billingCycle})
- Amount: ₹${amountRupees}
- Payment ID: ${params.paymentId}
- Subscription ID: ${params.subscriptionId}
- Location: ${params.city}, ${params.state}
- Timestamp: ${params.timestamp}
  `.trim();

  return dispatchEmail({
    to: ownerEmail,
    subject,
    html,
    text,
    template: 'owner_subscriber_alert',
    idempotencyKey,
  });
}

/**
 * Dispatches an alert when payment fails
 */
export async function sendPaymentFailedEmail(
  params: PaymentFailedEmailParams
): Promise<EmailDispatchResult> {
  const idempotencyKey = `payment_failed_${params.subscriptionId}_${Date.now()}`;
  const plan = PRICING_PLANS[params.planId];
  const subject = `Action Required: Payment failed for PayTrail ${plan.name}`;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; background-color: #0A0A0A; color: #F2EFEA; padding: 24px 12px;">
  <div style="max-width: 580px; margin: 0 auto; background-color: #141414; border: 2px solid #DC2626; border-radius: 12px; padding: 28px;">
    <h2 style="color: #EF4444; margin-top: 0;">Payment Incomplete</h2>
    <p style="font-size: 14px; color: #D4D4D4;">Hi ${escapeHtml(params.customerName)},</p>
    <p style="font-size: 14px; color: #A3A3A3;">
      We were unable to process the recurring payment for your <strong>PayTrail ${escapeHtml(plan.name)}</strong> subscription.
    </p>
    <p style="font-size: 13px; color: #A3A3A3;">
      Your access remains active during a 3-day grace period. Please update your payment method to avoid interruption to your WhatsApp reminders and tax invoicing:
    </p>
    <div style="margin: 24px 0;">
      <a href="${params.retryUrl}" style="background-color: #EF4444; color: #FFFFFF; font-weight: bold; font-size: 13px; padding: 12px 20px; border-radius: 6px; text-decoration: none;">Update Payment Method &rarr;</a>
    </div>
    <div style="font-size: 11px; color: #737373; margin-top: 24px; border-top: 1px solid #262626; padding-top: 14px;">
      <p style="margin: 0; color: #666666;">
        ${escapeHtml(siteConfig.businessName)} &bull; Need help? Contact <a href="mailto:${escapeHtml(siteConfig.supportEmail)}" style="color: #888888;">${escapeHtml(siteConfig.supportEmail)}</a>
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
Payment Incomplete for PayTrail ${plan.name}

Hi ${params.customerName},

We were unable to process the recurring payment for your PayTrail ${plan.name} subscription.
Please update your payment method to maintain uninterrupted service:
${params.retryUrl}
  `.trim();

  return dispatchEmail({
    to: params.customerEmail,
    subject,
    html,
    text,
    template: 'payment_failed',
    idempotencyKey,
  });
}

/**
 * Dispatches an email when subscription is cancelled
 */
export async function sendSubscriptionCancelledEmail(
  params: SubscriptionCancelledEmailParams
): Promise<EmailDispatchResult> {
  const idempotencyKey = `cancelled_${params.subscriptionId}`;
  if (await isEmailAlreadyDispatched(idempotencyKey)) {
    return { success: true };
  }

  const plan = PRICING_PLANS[params.planId];
  const subject = `Your PayTrail ${plan.name} subscription has been cancelled`;

  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; background-color: #0A0A0A; color: #F2EFEA; padding: 24px 12px;">
  <div style="max-width: 580px; margin: 0 auto; background-color: #141414; border: 2px solid #262626; border-radius: 12px; padding: 28px;">
    <h2 style="color: #FFFFFF; margin-top: 0;">Subscription Cancelled</h2>
    <p style="font-size: 14px; color: #D4D4D4;">Hi ${escapeHtml(params.customerName)},</p>
    <p style="font-size: 14px; color: #A3A3A3;">
      Your cancellation request for <strong>PayTrail ${escapeHtml(plan.name)}</strong> has been processed.
    </p>
    <p style="font-size: 13px; color: #A3A3A3;">
      You will retain full access to all ${escapeHtml(plan.name)} features until <strong>${escapeHtml(params.effectiveEndDate)}</strong>. After this date, your account will gently transition to the Free plan. None of your past invoices or deal records will be deleted.
    </p>
    <div style="font-size: 11px; color: #737373; margin-top: 24px; border-top: 1px solid #262626; padding-top: 14px;">
      <p style="margin: 0; color: #666666;">
        ${escapeHtml(siteConfig.businessName)} &bull; Questions or refund requests? Contact <a href="mailto:${escapeHtml(siteConfig.supportEmail)}" style="color: #888888;">${escapeHtml(siteConfig.supportEmail)}</a>
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
PayTrail ${plan.name} Subscription Cancelled

Hi ${params.customerName},

Your cancellation request has been processed. You will retain full access until ${params.effectiveEndDate}.
After that, your account transitions to the Free plan. Your past data remains completely safe.
  `.trim();

  return dispatchEmail({
    to: params.customerEmail,
    subject,
    html,
    text,
    template: 'subscription_cancelled',
    idempotencyKey,
  });
}

/**
 * Core internal Resend transport with dev/mock fallback
 */
async function dispatchEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  template: string;
  idempotencyKey: string;
}): Promise<EmailDispatchResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'PayTrail Billing <billing@notifications.paytrail.online>';

  const isMock = !apiKey || apiKey.includes('placeholder') || apiKey.includes('test');

  if (isMock) {
    logger.info(`[Email MOCK] Dispatched "${params.subject}" to ${params.to}`);
    await recordEmailDispatch({
      idempotencyKey: params.idempotencyKey,
      recipientEmail: params.to,
      template: params.template,
      subject: params.subject,
      status: 'mock',
    });
    return { success: true, isMock: true, messageId: `mock_email_${Date.now()}` };
  }

  try {
    const resend = new Resend(apiKey);
    const replyToEmail = siteConfig.supportEmail || undefined;
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: params.to,
      replyTo: replyToEmail,
      subject: params.subject,
      html: params.html,
      text: params.text,
    });

    if (error) {
      logger.error('[Email Error] Failed to send via Resend', error);
      await recordEmailDispatch({
        idempotencyKey: params.idempotencyKey,
        recipientEmail: params.to,
        template: params.template,
        subject: params.subject,
        status: 'failed',
        errorMessage: error.message,
      });
      return { success: false, error: error.message };
    }

    await recordEmailDispatch({
      idempotencyKey: params.idempotencyKey,
      recipientEmail: params.to,
      template: params.template,
      subject: params.subject,
      resendMessageId: data?.id,
      status: 'sent',
    });

    return { success: true, messageId: data?.id };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown exception';
    logger.error('[Email Exception]', err);
    await recordEmailDispatch({
      idempotencyKey: params.idempotencyKey,
      recipientEmail: params.to,
      template: params.template,
      subject: params.subject,
      status: 'failed',
      errorMessage: errorMsg,
    });
    return { success: false, error: errorMsg };
  }
}
