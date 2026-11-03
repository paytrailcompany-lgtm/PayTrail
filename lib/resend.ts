import { Resend } from 'resend';
import { formatINR, formatDate } from './utils';
import { getReminderContentMeta } from './reminder-engine';
import { escapeHtml } from './security/sanitize';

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

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://paytrail.in';
  const invoiceUrl = invoice ? `${appUrl}/invoices/${invoice.id}` : null;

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
        invoiceUrl
          ? `
      <div style="text-align: center; margin-bottom: 28px;">
        <a href="${invoiceUrl}" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600; padding: 12px 24px; border-radius: 6px; box-shadow: 0 1px 2px rgba(0,0,0,0.1);">
          View & Download Tax Invoice (${safeInvoiceNumber}) &rarr;
        </a>
      </div>`
          : ''
      }

      <p style="font-size: 13px; color: #64748b; line-height: 1.6; margin-bottom: 0;">
        If this payment has already been initiated, please share the transaction UTR reference with <strong>${safeCreatorName}</strong> to reconcile your account.
      </p>
    </div>

    <!-- Footer -->
    <div style="padding: 20px 32px; background-color: #f8fafc; border-top: 1px solid #f1f5f9; font-size: 11px; color: #94a3b8; line-height: 1.6;">
      <p style="margin: 0;">
        This automated payment reminder was dispatched on behalf of <strong>${safeCreatorBusiness}</strong> using PayTrail. Reminders stop automatically once settlement is recorded.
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
  `.trim();

  return {
    subject: meta.subject,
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
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'PayTrail <onboarding@resend.dev>';

  const emailContent = buildReminderEmailHtml(params);

  // If Resend API key is not configured or in mock/dev mode
  if (!apiKey || apiKey === 're_123' || apiKey.startsWith('mock_')) {
    console.log('\n[PayTrail Reminder Engine: Mock Email Dispatch]');
    console.log(`To: ${params.recipient.name} <${params.recipient.email}>`);
    console.log(`From: ${fromEmail}`);
    console.log(`Subject: ${emailContent.subject}`);
    console.log(`Amount: ${formatINR(params.milestone.amount_paise)} | Stage: ${params.milestone.label}`);
    console.log('--------------------------------------------------\n');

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
      console.error('[Resend Error]', error);
      return { success: false, error: error.message };
    }

    return {
      success: true,
      messageId: data?.id,
      mock: false,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown email dispatch error';
    console.error('[Email Send Exception]', errorMsg);
    return { success: false, error: errorMsg };
  }
}
