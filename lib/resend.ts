import 'server-only';
import { Resend } from 'resend';
import { formatINR, formatDate } from './utils';
import { getReminderContentMeta } from './reminder-engine';
import { escapeHtml, sanitizeEmailHeader, sanitizeHttpUrl } from './security/sanitize';
import { signOptOutToken } from './dpdp/hashing';
import { logger } from './logger';

export interface EmailReminderParams {
  recipient: {
    name: string;
    email: string;
    role: string;
  };
  creator: {
    full_name: string;
    business_name: string;
    email?: string;
    upi_id: string;
    bank_details?: {
      account_number?: string;
      ifsc?: string;
      bank_name?: string;
      beneficiary_name?: string;
    } | null;
  };
  deal: {
    id: string;
    campaign_name: string;
    deliverables: string;
  };
  milestone: {
    id: string;
    label: string;
    custom_label: string | null;
    amount_paise: number;
    due_date: string;
    daysDiff: number;
  };
  invoice?: {
    id: string;
    invoice_number: string;
    total_paise: number;
  } | null;
  offsetDays: number;
}

export interface EmailSendResult {
  success: boolean;
  messageId?: string;
  mock?: boolean;
  error?: string;
}

/**
 * Generates responsive, clean fintech HTML for payment reminder emails
 */
export function buildReminderEmailHtml(params: EmailReminderParams): {
  subject: string;
  html: string;
  text: string;
} {
  const { recipient, creator, deal, milestone, invoice, offsetDays } = params;

  const stageName =
    milestone.label === 'custom'
      ? milestone.custom_label || 'Milestone Stage'
      : milestone.label.replace(/_/g, ' ').toUpperCase();

  const formattedAmount = formatINR(milestone.amount_paise);
  const formattedDueDate = formatDate(milestone.due_date);

  const meta = getReminderContentMeta({
    offsetDays,
    campaignName: deal.campaign_name,
    stageName,
    amountFormatted: formattedAmount,
    daysDiff: milestone.daysDiff,
  });

  const rawAppUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online';
  const appUrl = sanitizeHttpUrl(rawAppUrl) || 'https://www.paytrail.online';
  const invoiceUrl = invoice ? `${appUrl}/invoices/${encodeURIComponent(invoice.id)}` : null;
  const safeInvoiceUrlHtml = invoiceUrl ? escapeHtml(invoiceUrl) : null;

  // Semantic badge color
  let badgeBg = '#f4f4f5';
  let badgeText = '#27272a';
  let badgeBorder = '#e4e4e7';

  if (meta.tone === 'friendly') {
    badgeBg = '#eff6ff';
    badgeText = '#1d4ed8';
    badgeBorder = '#bfdbfe';
  } else if (meta.tone === 'due') {
    badgeBg = '#fffbeb';
    badgeText = '#b45309';
    badgeBorder = '#fde68a';
  } else if (meta.tone === 'mild') {
    badgeBg = '#fef2f2';
    badgeText = '#b91c1c';
    badgeBorder = '#fecaca';
  } else if (meta.tone === 'firm' || meta.tone === 'final') {
    badgeBg = '#7f1d1d';
    badgeText = '#ffffff';
    badgeBorder = '#991b1b';
  }

  // HTML Entity Sanitization for XSS Prevention
  const safeRecipientName = escapeHtml(recipient.name || 'Finance Team');
  const safeCreatorBusiness = escapeHtml(creator.business_name);
  const safeCreatorName = escapeHtml(creator.full_name);
  const safeCampaignName = escapeHtml(deal.campaign_name);
  const safeStageName = escapeHtml(stageName);
  const safeDueDate = escapeHtml(formattedDueDate);
  const safeAmount = escapeHtml(formattedAmount);
  const safeInvoiceNumber = invoice ? escapeHtml(invoice.invoice_number) : '';
  const safeUpiId = escapeHtml(creator.upi_id);
  const safeHeading = escapeHtml(meta.heading);
  const safeSubject = escapeHtml(meta.subject);

  const safeBank = creator.bank_details
    ? {
        account_number: escapeHtml(creator.bank_details.account_number),
        ifsc: escapeHtml(creator.bank_details.ifsc || '-'),
        beneficiary_name: escapeHtml(creator.bank_details.beneficiary_name || creator.business_name),
      }
    : null;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeSubject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px 12px; color: #0f172a; line-height: 1.5;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
    
    <!-- Top Header -->
    <div style="padding: 24px 32px; border-bottom: 1px solid #f1f5f9; background-color: #ffffff; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; font-family: monospace;">PAYTRAIL SETTLEMENT DISPATCH</div>
        <div style="font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 2px;">${safeCreatorBusiness}</div>
      </div>
      <div style="display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 11px; font-weight: 600; text-transform: uppercase; background-color: ${badgeBg}; color: ${badgeText}; border: 1px solid ${badgeBorder};">
        ${safeHeading}
      </div>
    </div>

    <!-- Main Body -->
    <div style="padding: 32px;">
      <p style="font-size: 14px; color: #334155; margin-top: 0; margin-bottom: 20px;">
        Dear ${safeRecipientName},
      </p>

      <p style="font-size: 14px; color: #334155; margin-bottom: 24px; line-height: 1.6;">
        ${
          offsetDays < 0
            ? `This is a friendly reminder regarding the upcoming payment milestone for the <strong>${safeCampaignName}</strong> sponsorship agreement with <strong>${safeCreatorBusiness}</strong>.`
            : offsetDays === 0
            ? `This is a reminder that the milestone settlement for <strong>${safeCampaignName}</strong> is due today (${safeDueDate}).`
            : `We are writing to follow up on the overdue payment milestone for <strong>${safeCampaignName}</strong>, which is currently <strong>${milestone.daysDiff} days past its agreed due date (${safeDueDate})</strong>.`
        }
      </p>

      <!-- Commercial Card -->
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
        <div style="font-size: 11px; font-family: monospace; text-transform: uppercase; color: #64748b; margin-bottom: 4px;">Milestone Payable</div>
        <div style="font-size: 26px; font-weight: 700; color: #0f172a; font-family: monospace; margin-bottom: 16px;">
          ${safeAmount}
        </div>

        <table style="width: 100%; font-size: 12px; border-collapse: collapse;">
          <tr style="border-top: 1px solid #e2e8f0;">
            <td style="padding: 8px 0; color: #64748b; width: 35%;">Campaign:</td>
            <td style="padding: 8px 0; font-weight: 600; color: #0f172a;">${safeCampaignName}</td>
          </tr>
          <tr style="border-top: 1px solid #e2e8f0;">
            <td style="padding: 8px 0; color: #64748b;">Payment Stage:</td>
            <td style="padding: 8px 0; font-weight: 600; color: #0f172a;">${safeStageName}</td>
          </tr>
          <tr style="border-top: 1px solid #e2e8f0;">
            <td style="padding: 8px 0; color: #64748b;">Agreed Due Date:</td>
            <td style="padding: 8px 0; font-weight: 600; color: #0f172a;">${safeDueDate}</td>
          </tr>
          ${
            invoice
              ? `
          <tr style="border-top: 1px solid #e2e8f0;">
            <td style="padding: 8px 0; color: #64748b;">Tax Invoice Reference:</td>
            <td style="padding: 8px 0; font-family: monospace; font-weight: 600; color: #0f172a;">${safeInvoiceNumber}</td>
          </tr>`
              : ''
          }
        </table>
      </div>

      <!-- Payment / Remittance Coordinates -->
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin-bottom: 28px;">
        <div style="font-size: 11px; font-family: monospace; text-transform: uppercase; font-weight: 700; color: #475569; margin-bottom: 12px;">
          Settlement Instructions (Direct Bank & UPI)
        </div>

        <div style="font-size: 12px; color: #1e293b; margin-bottom: 8px;">
          <strong>Primary UPI ID:</strong> <span style="font-family: monospace; background-color: #ffffff; padding: 2px 6px; border: 1px solid #cbd5e1; border-radius: 4px;">${safeUpiId}</span>
        </div>

        ${
          safeBank?.account_number
            ? `
        <div style="font-size: 12px; color: #1e293b; margin-bottom: 4px;">
          <strong>Account Number:</strong> <span style="font-family: monospace;">${safeBank.account_number}</span>
        </div>
        <div style="font-size: 12px; color: #1e293b; margin-bottom: 4px;">
          <strong>IFSC Code:</strong> <span style="font-family: monospace;">${safeBank.ifsc}</span>
        </div>
        <div style="font-size: 12px; color: #1e293b;">
          <strong>Beneficiary:</strong> <span>${safeBank.beneficiary_name}</span>
        </div>`
            : ''
        }
      </div>

      <!-- Invoice CTA Button if invoice exists -->
      ${
        safeInvoiceUrlHtml
          ? `
      <div style="text-align: center; margin-bottom: 28px;">
        <a href="${safeInvoiceUrlHtml}" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600; padding: 12px 24px; border-radius: 6px; box-shadow: 0 1px 2px rgba(0,0,0,0.1);">
          View & Download Tax Invoice (${safeInvoiceNumber}) &rarr;
        </a>
      </div>`
          : ''
      }

      <p style="font-size: 13px; color: #64748b; line-height: 1.6; margin-bottom: 0;">
        If this payment has already been initiated, please share the transaction UTR reference with <strong>${safeCreatorName}</strong> to reconcile your account.
      </p>
    </div>

    <!-- Statutory Notice & Opt-Out Footer (DPDP Act 2023) -->
    <div style="padding: 20px 32px; background-color: #f8fafc; border-top: 1px solid #f1f5f9; font-size: 11px; color: #64748b; line-height: 1.6;">
      <p style="margin: 0 0 6px 0; font-weight: 600; color: #475569;">
        Notice of Processing (Digital Personal Data Protection Act, 2023)
      </p>
      <p style="margin: 0 0 10px 0;">
        This automated payment reminder was dispatched by <strong>PayTrail Technologies</strong> on behalf of <strong>${safeCreatorBusiness}</strong> regarding the payment milestone for <strong>${safeCampaignName}</strong>. Your business email was provided by ${safeCreatorBusiness} solely for billing and invoice settlement communications.
      </p>
      <p style="margin: 0; font-size: 11px;">
        To stop receiving automated reminders for this email address:
        <a href="${appUrl}/data-request/opt-out?token=${signOptOutToken({ email: recipient.email })}" style="color: #0284c7; text-decoration: underline; font-weight: 600;">Unsubscribe & Stop Reminders</a> &bull;
        <a href="${appUrl}/data-request" style="color: #64748b; text-decoration: underline;">Exercise Data Privacy Rights</a>
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
${meta.subject}

Dear ${recipient.name || 'Finance Team'},

${
  offsetDays < 0
    ? `This is a friendly reminder regarding the upcoming payment milestone for ${deal.campaign_name} with ${creator.business_name}.`
    : offsetDays === 0
    ? `This is a reminder that the milestone settlement for ${deal.campaign_name} is due today (${formattedDueDate}).`
    : `We are writing to follow up on the overdue payment milestone for ${deal.campaign_name}, which is ${milestone.daysDiff} days past its agreed due date (${formattedDueDate}).`
}

Payable Amount: ${formattedAmount}
Campaign: ${deal.campaign_name}
Stage: ${stageName}
Due Date: ${formattedDueDate}
${invoice ? `Tax Invoice: ${invoice.invoice_number}` : ''}

Payment Coordinates:
UPI ID: ${creator.upi_id}
${creator.bank_details?.account_number ? `Account: ${creator.bank_details.account_number}\nIFSC: ${creator.bank_details.ifsc}\nBeneficiary: ${creator.bank_details.beneficiary_name}` : ''}
${invoiceUrl ? `View Invoice: ${invoiceUrl}` : ''}

Best regards,
${creator.full_name} (${creator.business_name})

--------------------------------------------------
NOTICE OF PROCESSING (Digital Personal Data Protection Act, 2023):
Dispatched by PayTrail on behalf of ${creator.business_name} regarding ${deal.campaign_name}.
Your business contact details are processed solely for invoicing and payment reminders.
To stop reminders: ${appUrl}/data-request/opt-out?token=${signOptOutToken({ email: recipient.email })}
To exercise data rights: ${appUrl}/data-request
  `.trim();

  return {
    subject: sanitizeEmailHeader(meta.subject),
    html,
    text,
  };
}

/**
 * Sends a transactional reminder email through Resend (with development fallback)
 */
export async function sendReminderEmail(
  params: EmailReminderParams
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'PayTrail Reminders <billing@notifications.paytrail.online>';

  const emailContent = buildReminderEmailHtml(params);

  // If Resend API key is not configured or in mock/dev mode
  if (!apiKey || apiKey === 're_123' || apiKey.startsWith('mock_')) {
    logger.info('[PayTrail Reminder Engine: Mock Email Dispatch]', {
      dealId: params.deal.id,
      milestoneId: params.milestone.id,
      stage: params.milestone.label,
      offsetDays: params.offsetDays,
    });

    return {
      success: true,
      messageId: `simulated-${Date.now()}`,
      mock: true,
    };
  }

  try {
    const resend = new Resend(apiKey);

    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [params.recipient.email],
      replyTo: params.creator.email || undefined,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
    });

    if (error) {
      logger.error('[Resend Error]', error);
      return { success: false, error: error.message };
    }

    return {
      success: true,
      messageId: data?.id,
      mock: false,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown email dispatch error';
    logger.error('[Email Send Exception]', err);
    return { success: false, error: errorMsg };
  }
}

export interface WorkInquiryEmailParams {
  creatorEmail: string;
  creatorName: string;
  creatorHandle: string;
  brandName: string;
  contactName: string;
  contactEmail: string;
  budgetINR?: number;
  message: string;
}

/**
 * Sends a work inquiry email from a brand or client to a creator via Resend.
 */
export async function sendWorkInquiryEmail(
  params: WorkInquiryEmailParams
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'PayTrail Inquiries <notifications@paytrail.online>';

  const budgetLine = params.budgetINR
    ? `<p><strong>Proposed Budget:</strong> ₹${params.budgetINR.toLocaleString('en-IN')}</p>`
    : '<p><strong>Proposed Budget:</strong> Open to discussion</p>';

  const html = `
    <!DOCTYPE html>
    <html>
      <head><meta charset="utf-8" /></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0B0B0B; color: #F5F5F5; padding: 24px;">
        <div style="max-width: 580px; margin: 0 auto; background-color: #141414; border: 1px solid #27272A; border-radius: 12px; padding: 28px;">
          <div style="margin-bottom: 20px; border-bottom: 2px solid #FF5A1F; padding-bottom: 12px;">
            <h2 style="color: #F5F5F5; margin: 0; font-size: 20px;">New Brand Sponsorship Inquiry</h2>
            <p style="color: #929292; font-size: 13px; margin: 4px 0 0 0;">Received via your PayTrail Get Paid link (@${escapeHtml(params.creatorHandle)})</p>
          </div>

          <div style="font-size: 14px; line-height: 1.6; color: #D4D4D8; margin-bottom: 24px;">
            <p>Hi <strong>${escapeHtml(params.creatorName)}</strong>,</p>
            <p><strong>${escapeHtml(params.contactName)}</strong> from <strong>${escapeHtml(params.brandName)}</strong> has sent you a new collaboration inquiry:</p>
            
            <div style="background-color: #1E1E1E; border-left: 3px solid #FF5A1F; padding: 16px; border-radius: 6px; margin: 16px 0;">
              <p style="margin: 0 0 8px 0;"><strong>Brand:</strong> ${escapeHtml(params.brandName)}</p>
              <p style="margin: 0 0 8px 0;"><strong>Contact Name:</strong> ${escapeHtml(params.contactName)}</p>
              <p style="margin: 0 0 8px 0;"><strong>Contact Email:</strong> <a href="mailto:${escapeHtml(params.contactEmail)}" style="color: #FF5A1F; text-decoration: underline;">${escapeHtml(params.contactEmail)}</a></p>
              ${budgetLine}
              <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #2E2E2E;">
                <strong>Project Scope &amp; Message:</strong>
                <p style="margin: 6px 0 0 0; white-space: pre-wrap; color: #E4E4E7;">${escapeHtml(params.message)}</p>
              </div>
            </div>

            <p style="font-size: 13px; color: #929292;">
              To reply, simply click reply to this email or write directly to <a href="mailto:${escapeHtml(params.contactEmail)}" style="color: #FF5A1F;">${escapeHtml(params.contactEmail)}</a>.
            </p>
          </div>

          <div style="border-top: 1px solid #27272A; padding-top: 16px; font-size: 11px; color: #71717A; text-align: center;">
            Sent securely via PayTrail &bull; Never chase a brand for payment again
          </div>
        </div>
      </body>
    </html>
  `.trim();

  const text = `
New Brand Sponsorship Inquiry for @${params.creatorHandle}

From: ${params.contactName} (${params.brandName})
Contact Email: ${params.contactEmail}
Proposed Budget: ${params.budgetINR ? `₹${params.budgetINR.toLocaleString('en-IN')}` : 'Open to discussion'}

Message:
${params.message}

Reply directly to this email or write to ${params.contactEmail}.
  `.trim();

  // If in test or mock mode
  if (!apiKey || apiKey === 're_123' || apiKey.startsWith('mock_') || process.env.NODE_ENV === 'test') {
    return {
      success: true,
      messageId: `simulated-inquiry-${Date.now()}`,
      mock: true,
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [params.creatorEmail],
      replyTo: `${sanitizeEmailHeader(params.contactName, 100)} <${sanitizeEmailHeader(params.contactEmail, 255)}>`,
      subject: sanitizeEmailHeader(`New Brand Inquiry from ${params.brandName} (via PayTrail)`),
      html,
      text,
    });

    if (error) {
      logger.error('[Resend Inquiry Error]', error);
      return { success: false, error: error.message };
    }

    return {
      success: true,
      messageId: data?.id,
      mock: false,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown inquiry email dispatch error';
    return { success: false, error: errorMsg };
  }
}

export interface BrandPortalNotificationParams {
  type: 'change_request' | 'dispute' | 'payment_claimed';
  creatorEmail: string;
  creatorName: string;
  invoiceNumber: string;
  invoiceId: string;
  brandName: string;
  contactName: string;
  contactEmail: string;
  reason?: string;
  utr?: string;
  paidDate?: string;
}

/**
 * Sends real-time email notification to creator when a brand takes action on their invoice portal
 */
export async function sendBrandPortalNotificationEmail(
  params: BrandPortalNotificationParams
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'PayTrail <notifications@paytrail.online>';

  let subject = '';
  let heading = '';
  let badgeText = '';
  let bodyContent = '';

  const rawAppUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online';
  const appUrl = sanitizeHttpUrl(rawAppUrl) || 'https://www.paytrail.online';
  const invoiceUrl = `${appUrl}/invoices/${encodeURIComponent(params.invoiceId)}`;
  const safeInvoiceUrlHtml = escapeHtml(invoiceUrl);

  if (params.type === 'change_request') {
    subject = `Changes Requested: Invoice #${params.invoiceNumber} (${params.brandName})`;
    heading = `Changes Requested on Invoice #${escapeHtml(params.invoiceNumber)}`;
    badgeText = 'CHANGES REQUESTED';
    bodyContent = `
      <p style="margin: 0 0 12px 0;"><strong>From:</strong> ${escapeHtml(params.contactName)} (${escapeHtml(params.contactEmail)})</p>
      <p style="margin: 0 0 8px 0;"><strong>Brand:</strong> ${escapeHtml(params.brandName)}</p>
      <div style="background-color: #1A1A1A; border-left: 3px solid #FF5A1F; padding: 12px; margin: 12px 0; border-radius: 4px;">
        <strong style="color: #F5F5F5;">Details / Correction Requested:</strong>
        <p style="margin: 6px 0 0 0; color: #D4D4D8; white-space: pre-wrap;">${escapeHtml(params.reason || 'No specific details provided.')}</p>
      </div>
    `;
  } else if (params.type === 'dispute') {
    subject = `⚠️ Dispute Flagged: Invoice #${params.invoiceNumber} (${params.brandName})`;
    heading = `Dispute Raised on Invoice #${escapeHtml(params.invoiceNumber)}`;
    badgeText = 'DISPUTE RAISED';
    bodyContent = `
      <p style="margin: 0 0 12px 0;"><strong>From:</strong> ${escapeHtml(params.contactName)} (${escapeHtml(params.contactEmail)})</p>
      <p style="margin: 0 0 8px 0;"><strong>Brand:</strong> ${escapeHtml(params.brandName)}</p>
      <div style="background-color: #1A1A1A; border-left: 3px solid #EF4444; padding: 12px; margin: 12px 0; border-radius: 4px;">
        <strong style="color: #EF4444;">Dispute Reason:</strong>
        <p style="margin: 6px 0 0 0; color: #D4D4D8; white-space: pre-wrap;">${escapeHtml(params.reason || 'No specific details provided.')}</p>
      </div>
      <p style="font-size: 12px; color: #929292; margin-top: 8px;">
        <em>Notice: Automated reminder emails for this invoice have been paused until this dispute is resolved.</em>
      </p>
    `;
  } else if (params.type === 'payment_claimed') {
    subject = `💰 Payment Reported: Invoice #${params.invoiceNumber} (${params.brandName})`;
    heading = `Payment Reported for Invoice #${escapeHtml(params.invoiceNumber)}`;
    badgeText = 'PAYMENT REPORTED';
    bodyContent = `
      <p style="margin: 0 0 8px 0;"><strong>Brand:</strong> ${escapeHtml(params.brandName)}</p>
      <p style="margin: 0 0 8px 0;"><strong>Transaction UTR / Ref:</strong> <code style="font-family: monospace; background: #262626; padding: 2px 6px; border-radius: 4px; color: #10B981;">${escapeHtml(params.utr || 'N/A')}</code></p>
      <p style="margin: 0 0 8px 0;"><strong>Reported Date:</strong> ${escapeHtml(params.paidDate || 'Today')}</p>
      <p style="font-size: 13px; color: #F5F5F5; margin-top: 12px; background: #181818; padding: 10px; border-radius: 6px; border: 1px solid #27272A;">
        👉 <strong>Action Required:</strong> Check your bank statement to verify receipt of funds. Once verified, click below to confirm receipt and mark the invoice paid.
      </p>
    `;
  }

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0B0B0B; color: #F5F5F5; margin: 0; padding: 24px; }
          .container { max-width: 560px; margin: 0 auto; background-color: #141414; border: 1px solid #262626; border-radius: 12px; padding: 28px; }
          .btn { display: inline-block; background-color: #FF5A1F; color: #FFFFFF !important; text-decoration: none; font-weight: bold; padding: 10px 20px; border-radius: 8px; font-size: 14px; margin-top: 16px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div style="margin-bottom: 20px; border-bottom: 1px solid #262626; padding-bottom: 16px; display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 18px; font-weight: bold; color: #F5F5F5;">Pay<span style="color: #FF5A1F;">Trail</span></span>
            <span style="font-size: 10px; font-family: monospace; font-weight: bold; background: #262626; color: #A1A1AA; padding: 4px 8px; border-radius: 4px;">${badgeText}</span>
          </div>

          <h2 style="font-size: 18px; margin-top: 0; color: #F5F5F5;">${heading}</h2>
          <p style="font-size: 14px; color: #A1A1AA;">Hi ${escapeHtml(params.creatorName)},</p>
          <div style="font-size: 14px; color: #E4E4E7; line-height: 1.5;">
            ${bodyContent}
          </div>

          <div style="text-align: center; margin-top: 24px;">
            <a href="${safeInvoiceUrlHtml}" class="btn">View Invoice in Dashboard &rarr;</a>
          </div>

          <div style="border-top: 1px solid #262626; margin-top: 28px; padding-top: 16px; font-size: 11px; color: #71717A; text-align: center;">
            Sent securely via PayTrail Brand Approval Portal
          </div>
        </div>
      </body>
    </html>
  `.trim();

  const text = `
PayTrail Invoice Notification: ${badgeText}
Invoice #${params.invoiceNumber} (${params.brandName})

Hi ${params.creatorName},

Brand action: ${params.type}
Brand: ${params.brandName}
Contact: ${params.contactName} (${params.contactEmail})
${params.reason ? `Details: ${params.reason}` : ''}
${params.utr ? `UTR: ${params.utr}` : ''}

View Invoice in Dashboard: ${invoiceUrl}
  `.trim();

  if (!apiKey || apiKey === 're_123' || apiKey.startsWith('mock_') || process.env.NODE_ENV === 'test') {
    return {
      success: true,
      messageId: `simulated-portal-notif-${Date.now()}`,
      mock: true,
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [params.creatorEmail],
      replyTo: `${sanitizeEmailHeader(params.contactName, 100)} <${sanitizeEmailHeader(params.contactEmail, 255)}>`,
      subject: sanitizeEmailHeader(subject),
      html,
      text,
    });

    if (error) {
      logger.error('[Resend Portal Notif Error]', error);
      return { success: false, error: error.message };
    }

    return {
      success: true,
      messageId: data?.id,
      mock: false,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Portal notification email dispatch error';
    return { success: false, error: errorMsg };
  }
}


export interface GrievanceAcknowledgementParams {
  recipientEmail: string;
  recipientName: string;
  ticketNumber: string;
  subject: string;
  targetDays?: number;
  grievanceOfficerName?: string;
}

/**
 * Dispatches an automated formal grievance acknowledgement under DPDP Act 2023 Section 13
 */
export async function sendGrievanceAcknowledgementEmail(
  params: GrievanceAcknowledgementParams
): Promise<{ success: boolean; messageId?: string; error?: string; mock?: boolean }> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'grievance@paytrail.online';
  const targetDays = params.targetDays || 7;
  const officerName = params.grievanceOfficerName || 'Grievance Redressal Desk';

  const safeSubject = `[PayTrail Grievance] Acknowledgement - Ticket #${sanitizeEmailHeader(params.ticketNumber, 50)}`;

  const html = `
    <!DOCTYPE html>
    <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #111; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 20px;">
          <h2 style="margin: 0; font-size: 20px;">PayTrail Grievance Redressal Desk</h2>
          <p style="margin: 4px 0 0; font-size: 12px; color: #666;">Statutory Intimation under Digital Personal Data Protection Act, 2023 (Section 13)</p>
        </div>
        <p>Dear ${escapeHtml(params.recipientName)},</p>
        <p>We acknowledge receipt of your data protection inquiry/grievance regarding: <strong>${escapeHtml(params.subject)}</strong>.</p>
        <div style="background-color: #f4f4f5; border: 1px solid #e4e4e7; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <p style="margin: 0 0 8px; font-size: 13px;"><strong>Ticket Number:</strong> ${escapeHtml(params.ticketNumber)}</p>
          <p style="margin: 0 0 8px; font-size: 13px;"><strong>Designated Officer:</strong> ${escapeHtml(officerName)}</p>
          <p style="margin: 0; font-size: 13px;"><strong>Resolution Commitment:</strong> Within ${targetDays} business days</p>
        </div>
        <p style="font-size: 13px; color: #444;">Our Grievance Officer is reviewing your request in accordance with the DPDP Rules, 2025. You will receive further updates directly on this email thread.</p>
        <p style="font-size: 12px; color: #888; margin-top: 30px; border-top: 1px solid #eee; padding-top: 12px;">
          PayTrail India &bull; Grievance Email: grievance@paytrail.online &bull; www.paytrail.online
        </p>
      </body>
    </html>
  `.trim();

  const text = `
PayTrail Grievance Redressal Desk
Ticket Number: ${params.ticketNumber}

Dear ${params.recipientName},

We acknowledge receipt of your data protection inquiry/grievance regarding: "${params.subject}".

Designated Officer: ${officerName}
Resolution Commitment: Within ${targetDays} business days

Our Grievance Officer is reviewing your submission in accordance with Section 13 of the Digital Personal Data Protection Act, 2023.

PayTrail India | grievance@paytrail.online
  `.trim();

  if (!apiKey || apiKey === 're_123' || apiKey.startsWith('mock_') || process.env.NODE_ENV === 'test') {
    return {
      success: true,
      messageId: `simulated-grievance-ack-${Date.now()}`,
      mock: true,
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [params.recipientEmail],
      subject: safeSubject,
      html,
      text,
    });

    if (error) {
      logger.error('[Resend Grievance Ack Error]', error);
      return { success: false, error: error.message };
    }

    return {
      success: true,
      messageId: data?.id,
      mock: false,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Grievance acknowledgement dispatch error';
    return { success: false, error: errorMsg };
  }
}

export interface ErasureConfirmationEmailParams {
  recipientEmail: string;
  recipientName: string;
  certificateId: string;
  anonymizedSubjectHash: string;
  certificateText: string;
  hasArchivedInvoices: boolean;
}

/**
 * Dispatches an official Deletion Certificate and completion confirmation
 * under Section 12(3) of India's Digital Personal Data Protection Act, 2023.
 */
export async function sendErasureConfirmationEmail(
  params: ErasureConfirmationEmailParams
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail =
    process.env.RESEND_FROM_EMAIL ||
    'PayTrail Privacy Officer <privacy@notifications.paytrail.online>';

  const subject = `[CONFIRMATION] Account Erasure & Deletion Certificate (${params.certificateId})`;
  const safeSubject = sanitizeEmailHeader(subject);
  const safeName = escapeHtml(params.recipientName || 'Creator');

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${safeSubject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px 12px; color: #0f172a;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
    <div style="padding: 24px 32px; border-bottom: 1px solid #f1f5f9; background-color: #0f172a; color: #ffffff;">
      <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #94a3b8; font-family: monospace;">PAYTRAIL STATUTORY NOTICE</div>
      <div style="font-size: 18px; font-weight: 700; color: #ffffff; margin-top: 4px;">Account Erasure Completed</div>
    </div>
    <div style="padding: 32px;">
      <p style="font-size: 14px; color: #334155; margin-top: 0;">Dear ${safeName},</p>
      <p style="font-size: 14px; color: #334155; line-height: 1.6;">
        This email confirms that your Right to Erasure request under Section 12(3) of the <strong>Digital Personal Data Protection Act, 2023</strong> has been executed.
      </p>
      <p style="font-size: 14px; color: #334155; line-height: 1.6;">
        All personal profile coordinates, bank accounts, UPI IDs, brand contacts, and negotiation logs associated with your account have been permanently erased and irreversibly anonymized.
      </p>
      ${
        params.hasArchivedInvoices
          ? `
      <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 16px; margin: 20px 0; font-size: 12px; color: #92400e; line-height: 1.5;">
        <strong>Statutory Tax Legal Hold (Section 8(7)):</strong><br>
        In compliance with Section 44AA of the Income Tax Act, 1961 and Section 36 of the CGST Act, 2017, historical GST tax invoices and accounting records have been moved to a restricted statutory tax archive. No further reminders or commercial processing will occur.
      </div>`
          : ''
      }
      <div style="margin-top: 24px;">
        <div style="font-size: 12px; font-weight: 700; color: #475569; text-transform: uppercase; margin-bottom: 8px;">Official Deletion Certificate</div>
        <pre style="background-color: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px; font-family: monospace; font-size: 11px; color: #1e293b; overflow-x: auto; white-space: pre-wrap;">${escapeHtml(params.certificateText)}</pre>
      </div>
    </div>
    <div style="padding: 16px 32px; background-color: #f8fafc; border-top: 1px solid #f1f5f9; font-size: 11px; color: #94a3b8; text-align: center;">
      PayTrail Technologies &bull; Designed to support Digital Personal Data Protection Act, 2023
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
Account Erasure Completed
Certificate ID: ${params.certificateId}

Dear ${params.recipientName || 'Creator'},

Your account erasure request under Section 12(3) of the Digital Personal Data Protection Act, 2023 has been executed.

All personal profile coordinates, bank accounts, UPI IDs, brand contacts, and negotiation logs have been permanently erased and irreversibly anonymized.

${params.hasArchivedInvoices ? 'NOTE: Historical GST tax invoices are retained in a restricted statutory tax archive pursuant to Section 44AA of the Income Tax Act, 1961 and Section 36 of the CGST Act, 2017.\n' : ''}
OFFICIAL DELETION CERTIFICATE:
${params.certificateText}

PayTrail Technologies | privacy@notifications.paytrail.online
  `.trim();

  if (!apiKey || apiKey === 're_123' || apiKey.startsWith('mock_') || process.env.NODE_ENV === 'test') {
    return {
      success: true,
      messageId: `simulated-erasure-conf-${Date.now()}`,
      mock: true,
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [params.recipientEmail],
      subject: safeSubject,
      html,
      text,
    });

    if (error) {
      logger.error('[Resend Erasure Confirmation Error]', error);
      return { success: false, error: error.message };
    }

    return {
      success: true,
      messageId: data?.id,
      mock: false,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Erasure confirmation dispatch error';
    return { success: false, error: errorMsg };
  }
}

export interface WhatsAppAttentionEmailParams {
  recipientEmail: string;
  recipientName?: string | null;
  displayPhoneNumber?: string | null;
  errorMessage?: string | null;
}

/**
 * Dispatches an alert email to the creator when their Bring-Your-Own WhatsApp
 * Business Account connection fails health check or encounters an invalid token.
 * Informs the creator that automated reminders will safely use email fallback,
 * and provides a link to reconnect their Meta credentials.
 */
export async function sendWhatsAppAttentionEmail(
  params: WhatsAppAttentionEmailParams
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail =
    process.env.RESEND_FROM_EMAIL ||
    'PayTrail Security & Alerts <security@notifications.paytrail.online>';

  const subject = '[Action Required] Your WhatsApp Business Connection Needs Attention';
  const safeSubject = sanitizeEmailHeader(subject);
  const safeName = escapeHtml(params.recipientName || 'Creator');
  const safePhone = escapeHtml(params.displayPhoneNumber || 'WhatsApp Business Number');
  const safeError = escapeHtml(params.errorMessage || 'Access token expired or permission revoked');

  const rawAppUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online';
  const appUrl = sanitizeHttpUrl(rawAppUrl) || 'https://www.paytrail.online';
  const settingsUrl = `${appUrl}/settings/integrations/whatsapp`;
  const safeSettingsUrl = escapeHtml(settingsUrl);

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${safeSubject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #09090b; margin: 0; padding: 24px 12px; color: #f4f4f5;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
    <div style="padding: 24px 32px; border-bottom: 1px solid #27272a; background-color: #09090b;">
      <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #f59e0b; font-family: monospace;">CONNECTION ALERT</div>
      <div style="font-size: 18px; font-weight: 700; color: #ffffff; margin-top: 4px;">WhatsApp Account Disconnected</div>
    </div>
    <div style="padding: 32px;">
      <p style="font-size: 14px; color: #d4d4d8; margin-top: 0;">Hi ${safeName},</p>
      <p style="font-size: 14px; color: #d4d4d8; line-height: 1.6;">
        During our daily automated health check, we could not connect to your Meta WhatsApp Business Account for <strong>${safePhone}</strong>.
      </p>
      
      <div style="background-color: #27272a; border-left: 4px solid #ef4444; border-radius: 4px; padding: 14px 16px; margin: 20px 0;">
        <div style="font-size: 11px; font-weight: 700; color: #a1a1aa; text-transform: uppercase; margin-bottom: 4px;">Meta Reported Issue</div>
        <div style="font-size: 13px; color: #fca5a5; font-family: monospace;">${safeError}</div>
      </div>

      <div style="background-color: #09090b; border: 1px solid #27272a; border-radius: 8px; padding: 16px; margin: 20px 0;">
        <div style="font-size: 13px; font-weight: 600; color: #10b981; margin-bottom: 4px;">&check; Your Brand Reminders Are Protected</div>
        <p style="font-size: 13px; color: #a1a1aa; margin: 0; line-height: 1.5;">
          PayTrail has automatically switched all scheduled payment follow-ups to <strong>Email Reminders</strong>. None of your brand payment milestones will be skipped or delayed.
        </p>
      </div>

      <p style="font-size: 14px; color: #d4d4d8; line-height: 1.6;">
        To resume WhatsApp reminders from your business number, please reconnect or generate a new System User Token in your Meta Business Suite.
      </p>

      <div style="margin: 28px 0; text-align: center;">
        <a href="${safeSettingsUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; border-radius: 8px; font-size: 14px; font-weight: 600; text-decoration: none; display: inline-block;">
          Manage WhatsApp Connection &rarr;
        </a>
      </div>
    </div>
    <div style="padding: 16px 32px; background-color: #09090b; border-top: 1px solid #27272a; font-size: 11px; color: #71717a; text-align: center;">
      PayTrail &bull; Automatic Fallback Active &bull; Zero Message Interruption
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
PayTrail Connection Alert: WhatsApp Account Disconnected
Account: ${params.displayPhoneNumber || 'WhatsApp Business Number'}

Hi ${params.recipientName || 'Creator'},

During our daily automated health check, we could not connect to your Meta WhatsApp Business Account for ${params.displayPhoneNumber || 'your configured number'}.

Meta Reported Issue:
${params.errorMessage || 'Access token expired or permission revoked'}

YOUR BRAND REMINDERS ARE PROTECTED:
PayTrail has automatically switched all scheduled payment follow-ups to Email Reminders. None of your brand payment milestones will be skipped or delayed.

To resume WhatsApp reminders from your business number, reconnect or refresh your token:
${settingsUrl}

PayTrail Security & Alerts | security@notifications.paytrail.online
  `.trim();

  if (!apiKey || apiKey === 're_123' || apiKey.startsWith('mock_') || process.env.NODE_ENV === 'test') {
    return {
      success: true,
      messageId: `simulated-wa-attention-${Date.now()}`,
      mock: true,
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [params.recipientEmail],
      subject: safeSubject,
      html,
      text,
    });

    if (error) {
      logger.error('[Resend WhatsApp Attention Alert Error]', error);
      return { success: false, error: error.message };
    }

    return {
      success: true,
      messageId: data?.id,
      mock: false,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'WhatsApp attention email dispatch error';
    return { success: false, error: errorMsg };
  }
}
