/**
 * Follow-up Communication Templates & Late Fee Calculations
 *
 * Professional, polite, non-AI written creator reminder templates.
 * Crafted specifically for Indian brand deals, agencies, and PR marketing managers.
 */

export type LateFeeRateType = 'percent_per_month' | 'percent_per_year' | 'flat_per_day';

export interface LateFeeCalculationInput {
  invoiceAmountINR: number;
  dueDate: string; // YYYY-MM-DD
  todayDate?: string; // YYYY-MM-DD (defaults to today)
  rateType: LateFeeRateType;
  rateValue: number; // e.g. 1.5 for 1.5%/month or 18 for 18%/year or 100 for ₹100/day
}

export interface LateFeeCalculationResult {
  invoiceAmountINR: number;
  dueDate: string;
  todayDate: string;
  daysLate: number;
  suggestedLateFeeINR: number;
  totalPayableINR: number;
  rateType: LateFeeRateType;
  rateValue: number;
}

export function calculateLateFee(input: LateFeeCalculationInput): LateFeeCalculationResult {
  const { invoiceAmountINR, dueDate, todayDate, rateType, rateValue } = input;
  const safeAmount = Math.max(0, Number(invoiceAmountINR) || 0);
  const safeRate = Math.max(0, Number(rateValue) || 0);

  const due = new Date(dueDate);
  const now = todayDate ? new Date(todayDate) : new Date();

  // Reset hours for pure calendar date diff
  due.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);

  const diffTime = now.getTime() - due.getTime();
  const daysLate = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));

  let suggestedLateFeeINR = 0;

  if (daysLate > 0 && safeAmount > 0 && safeRate > 0) {
    if (rateType === 'percent_per_month') {
      // Monthly interest prorated per day (rate / 100 / 30 * daysLate)
      suggestedLateFeeINR = Math.round((safeAmount * (safeRate / 100) * (daysLate / 30)) * 100) / 100;
    } else if (rateType === 'percent_per_year') {
      // Annual interest prorated per day (rate / 100 / 365 * daysLate)
      suggestedLateFeeINR = Math.round((safeAmount * (safeRate / 100) * (daysLate / 365)) * 100) / 100;
    } else if (rateType === 'flat_per_day') {
      // Flat rupee amount per day late
      suggestedLateFeeINR = Math.round(safeRate * daysLate * 100) / 100;
    }
  }

  const totalPayableINR = Math.round((safeAmount + suggestedLateFeeINR) * 100) / 100;

  return {
    invoiceAmountINR: safeAmount,
    dueDate,
    todayDate: now.toISOString().split('T')[0],
    daysLate,
    suggestedLateFeeINR,
    totalPayableINR,
    rateType,
    rateValue: safeRate,
  };
}

export type FollowUpTone = 'friendly' | 'firm' | 'final';

export interface FollowUpTemplateParams {
  creatorName: string;
  brandName: string;
  invoiceNumber: string;
  originalAmountFormatted?: string;
  daysLate?: number;
  lateFeeFormatted?: string;
  totalPayableFormatted?: string;
  dueDateFormatted?: string;
  upiId?: string;
  calculation?: LateFeeCalculationResult;
}

export interface FollowUpTemplateOutput {
  tone: FollowUpTone;
  label: string;
  bestFor: string;
  subject: string;
  emailBody: string;
  whatsappMessage: string;
  // Aliases for UI flexibility
  toneName?: string;
  recommendedWhen?: string;
  emailSubject?: string;
}

export interface FollowUpTemplatesResult {
  friendly: FollowUpTemplateOutput;
  firm: FollowUpTemplateOutput;
  formal: FollowUpTemplateOutput;
  final: FollowUpTemplateOutput;
  finalDemand: FollowUpTemplateOutput;
  legalDisclaimer: string;
}

export function generateFollowUpTemplates(params: FollowUpTemplateParams): FollowUpTemplatesResult {
  const {
    creatorName,
    brandName,
    invoiceNumber,
    upiId,
    calculation,
  } = params;

  const daysLate = calculation ? calculation.daysLate : (params.daysLate ?? 0);
  const originalAmountFormatted = calculation
    ? `₹${calculation.invoiceAmountINR.toLocaleString('en-IN')}`
    : (params.originalAmountFormatted ?? '₹0');
  const lateFeeFormatted = calculation
    ? `₹${calculation.suggestedLateFeeINR.toLocaleString('en-IN')}`
    : (params.lateFeeFormatted ?? '₹0');
  const totalPayableFormatted = calculation
    ? `₹${calculation.totalPayableINR.toLocaleString('en-IN')}`
    : (params.totalPayableFormatted ?? '₹0');
  const dueDateFormatted = calculation
    ? calculation.dueDate
    : (params.dueDateFormatted ?? '');

  const upiLine = upiId ? `\nUPI for immediate clearance: ${upiId}` : '';

  const friendly: FollowUpTemplateOutput = {
    tone: 'friendly',
    label: 'Gentle Reminder',
    toneName: 'Gentle Reminder',
    bestFor: '3 to 7 days overdue • Good relationship with marketing manager',
    recommendedWhen: '3 to 7 days overdue • Good relationship with marketing manager',
    subject: `Friendly follow-up: Invoice ${invoiceNumber} for ${brandName}`,
    emailSubject: `Friendly follow-up: Invoice ${invoiceNumber} for ${brandName}`,
    emailBody: `Hi ${brandName} Team,

Hope you're having a great week!

Quick check regarding Invoice ${invoiceNumber} (${originalAmountFormatted}) for our campaign deliverables, which was scheduled for payment on ${dueDateFormatted} (${daysLate} days ago).

Could you please confirm if this has been processed by your accounts team, or share an estimated clearance date? Let me know if you need any updated GST invoice copy or bank remittance details.
${upiLine}

Thanks so much,
${creatorName}`,
    whatsappMessage: `Hi ${brandName} team! Quick follow-up regarding invoice ${invoiceNumber} (${originalAmountFormatted}) due on ${dueDateFormatted}. Could you please check with your finance desk on the payment status? Thank you! - ${creatorName}`,
  };

  const firm: FollowUpTemplateOutput = {
    tone: 'firm',
    label: 'Formal Notice',
    toneName: 'Formal Notice',
    bestFor: '10 to 30 days overdue • Missed payment date with late interest accrued',
    recommendedWhen: '10 to 30 days overdue • Missed payment date with late interest accrued',
    subject: `Urgent: Overdue Settlement for Invoice ${invoiceNumber} (${daysLate} days overdue)`,
    emailSubject: `Urgent: Overdue Settlement for Invoice ${invoiceNumber} (${daysLate} days overdue)`,
    emailBody: `Dear ${brandName} Finance & Marketing Team,

This is a formal follow-up regarding Invoice ${invoiceNumber} for ${originalAmountFormatted}, which was due on ${dueDateFormatted} and is now ${daysLate} days overdue.

As per our agreed payment terms, delayed remittances incur an agreed late fee of ${lateFeeFormatted}, bringing the current outstanding balance to ${totalPayableFormatted}.

Please arrange for the settlement of this invoice within the next 48 business hours and share the UTR / transaction confirmation reference.
${upiLine}

Looking forward to your prompt response.

Regards,
${creatorName}`,
    whatsappMessage: `Hello ${brandName} team, invoice ${invoiceNumber} is now ${daysLate} days past its agreed due date (${dueDateFormatted}). Total payable with accrued late fee is ${totalPayableFormatted}. Please expedite payment release today and share the UTR reference. - ${creatorName}`,
  };

  const final: FollowUpTemplateOutput = {
    tone: 'final',
    label: 'Final Demand',
    toneName: 'Final Demand',
    bestFor: '30+ days overdue • Pre-legal escalation notice',
    recommendedWhen: '30+ days overdue • Pre-legal escalation notice',
    subject: `FINAL NOTICE: Overdue Payment Demand - Invoice ${invoiceNumber} (${brandName})`,
    emailSubject: `FINAL NOTICE: Overdue Payment Demand - Invoice ${invoiceNumber} (${brandName})`,
    emailBody: `To the Management & Accounts Payable Department of ${brandName},

RE: FINAL DEMAND NOTICE FOR UNPAID INVOICE ${invoiceNumber}

This is a final notice regarding the outstanding payment of ${originalAmountFormatted} for approved campaign deliverables completed by ${creatorName}, due on ${dueDateFormatted} (${daysLate} days overdue).

With contractual late fee charges of ${lateFeeFormatted}, the total amount payable stands at ${totalPayableFormatted}.

Despite previous reminders, this account remains unpaid. You are requested to remit the full amount within 3 business days of this notice. Failure to settle will leave us no choice but to escalate this matter to legal counsel and report the default to creator network directories.
${upiLine}

Please share the payment remittance advice immediately upon transfer.

Sincerely,
${creatorName}`,
    whatsappMessage: `FINAL DEMAND: Invoice ${invoiceNumber} for ${brandName} is now ${daysLate} days overdue. Total outstanding: ${totalPayableFormatted}. Please clear immediately to avoid formal legal escalation and commercial reporting. - ${creatorName}`,
  };

  const legalDisclaimer =
    'Late fee enforceability depends on your contract terms or written email agreement; consult a legal professional.';

  return {
    friendly,
    firm,
    formal: firm,
    final,
    finalDemand: final,
    legalDisclaimer,
  };
}
