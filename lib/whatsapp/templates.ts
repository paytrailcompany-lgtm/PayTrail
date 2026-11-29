/**
 * PayTrail Recommended WhatsApp Message Templates
 *
 * All templates are categorized as UTILITY per Meta Guidelines (non-promotional,
 * factual, transactional reminders regarding agreed deliverables and settlement dates).
 * Every template includes an unambiguous opt-out instruction footer.
 */

import type {
  ReminderTemplateStep,
  WhatsAppTemplateDefinition,
} from './types';

export interface TemplateBuildVariables {
  brandName: string;
  milestoneName: string;
  amountFormatted: string;
  dueDate?: string;
  invoiceNumber?: string;
  creatorName: string;
  receiptReference?: string;
}

export const RECOMMENDED_TEMPLATES: Record<ReminderTemplateStep, WhatsAppTemplateDefinition> = {
  upcoming_due: {
    step: 'upcoming_due',
    templateName: 'pt_rem_upcoming_due',
    category: 'UTILITY',
    language: 'en_US',
    description: 'Friendly reminder sent 3 days before payment milestone due date',
    bodyText:
      'Hello {{1}},\n\nThis is a payment reminder for the upcoming milestone "{{2}}".\n\nAmount: ₹{{3}}\nDue Date: {{4}}\nInvoice Reference: {{5}}\n\nPlease reply if you need any clarification or invoices re-sent.\n\nThank you,\n{{6}}\n\nReply STOP to opt out of reminders.',
    variableSlots: [
      'brand_name',
      'milestone_name',
      'amount',
      'due_date',
      'invoice_number',
      'creator_name',
    ],
  },
  due_today: {
    step: 'due_today',
    templateName: 'pt_rem_due_today',
    category: 'UTILITY',
    language: 'en_US',
    description: 'Notification sent on milestone due date',
    bodyText:
      'Hello {{1}},\n\nThis is a quick notification that the payment for "{{2}}" is due today.\n\nAmount Due: ₹{{3}}\nInvoice Reference: {{4}}\n\nPlease confirm once the settlement has been initiated.\n\nThank you,\n{{5}}\n\nReply STOP to opt out of reminders.',
    variableSlots: [
      'brand_name',
      'milestone_name',
      'amount',
      'invoice_number',
      'creator_name',
    ],
  },
  overdue_first: {
    step: 'overdue_first',
    templateName: 'pt_rem_overdue_first',
    category: 'UTILITY',
    language: 'en_US',
    description: 'Gentle follow-up sent 3 to 7 days after milestone due date',
    bodyText:
      'Hello {{1}},\n\nFollowing up regarding the payment for "{{2}}" which was scheduled for {{3}}.\n\nOutstanding Amount: ₹{{4}}\nInvoice Reference: {{5}}\n\nCould you please provide an estimated settlement date for this balance?\n\nThank you,\n{{6}}\n\nReply STOP to opt out of reminders.',
    variableSlots: [
      'brand_name',
      'milestone_name',
      'due_date',
      'amount',
      'invoice_number',
      'creator_name',
    ],
  },
  overdue_second: {
    step: 'overdue_second',
    templateName: 'pt_rem_overdue_second',
    category: 'UTILITY',
    language: 'en_US',
    description: 'Firm escalation follow-up sent 14 days after milestone due date',
    bodyText:
      'Hello {{1}},\n\nThis is an urgent follow-up regarding the overdue invoice for "{{2}}".\n\nOutstanding Amount: ₹{{3}}\nOriginal Due Date: {{4}}\nInvoice Reference: {{5}}\n\nPlease let us know when we can expect payment or if finance team assistance is required.\n\nThank you,\n{{6}}\n\nReply STOP to opt out of reminders.',
    variableSlots: [
      'brand_name',
      'milestone_name',
      'amount',
      'due_date',
      'invoice_number',
      'creator_name',
    ],
  },
  payment_received: {
    step: 'payment_received',
    templateName: 'pt_rem_payment_received',
    category: 'UTILITY',
    language: 'en_US',
    description: 'Payment acknowledgment sent when milestone is marked paid',
    bodyText:
      'Hello {{1}},\n\nWe have received your payment of ₹{{2}} for "{{3}}".\n\nInvoice Reference: {{4}}\nReceipt Reference: {{5}}\n\nThank you for collaborating with us!\n\n{{6}}\n\nReply STOP to opt out of reminders.',
    variableSlots: [
      'brand_name',
      'amount',
      'milestone_name',
      'invoice_number',
      'receipt_reference',
      'creator_name',
    ],
  },
};

export const TEMPLATE_EXAMPLES: Record<ReminderTemplateStep, string[]> = {
  upcoming_due: ['Acme Corp', 'Video Reel Draft', '25,000', '15 Dec 2026', 'INV-2026-001', 'Rohan Sharma'],
  due_today: ['Acme Corp', 'Deliverables Completed', '50,000', 'INV-2026-002', 'Rohan Sharma'],
  overdue_first: ['Acme Corp', 'Final Cut', '10 Dec 2026', '35,000', 'INV-2026-003', 'Rohan Sharma'],
  overdue_second: ['Acme Corp', 'Full Campaign Delivery', '75,000', '01 Dec 2026', 'INV-2026-004', 'Rohan Sharma'],
  payment_received: ['Acme Corp', '50,000', 'Sponsored Reel', 'INV-2026-005', 'REC-998877', 'Rohan Sharma'],
};

/**
 * Builds ordered positional parameters matching the template definition.
 */
export function buildTemplateParameters(
  step: ReminderTemplateStep,
  vars: TemplateBuildVariables
): string[] {
  switch (step) {
    case 'upcoming_due':
      return [
        vars.brandName,
        vars.milestoneName,
        vars.amountFormatted,
        vars.dueDate || 'N/A',
        vars.invoiceNumber || 'INV-PENDING',
        vars.creatorName,
      ];
    case 'due_today':
      return [
        vars.brandName,
        vars.milestoneName,
        vars.amountFormatted,
        vars.invoiceNumber || 'INV-PENDING',
        vars.creatorName,
      ];
    case 'overdue_first':
      return [
        vars.brandName,
        vars.milestoneName,
        vars.dueDate || 'N/A',
        vars.amountFormatted,
        vars.invoiceNumber || 'INV-PENDING',
        vars.creatorName,
      ];
    case 'overdue_second':
      return [
        vars.brandName,
        vars.milestoneName,
        vars.amountFormatted,
        vars.dueDate || 'N/A',
        vars.invoiceNumber || 'INV-PENDING',
        vars.creatorName,
      ];
    case 'payment_received':
      return [
        vars.brandName,
        vars.amountFormatted,
        vars.milestoneName,
        vars.invoiceNumber || 'INV-PENDING',
        vars.receiptReference || 'REC-CONFIRMED',
        vars.creatorName,
      ];
    default:
      return [];
  }
}

/**
 * Maps milestone offset days to the appropriate reminder step.
 */
export function mapOffsetDaysToReminderStep(offsetDays: number): ReminderTemplateStep {
  if (offsetDays < 0) return 'upcoming_due';
  if (offsetDays === 0) return 'due_today';
  if (offsetDays <= 7) return 'overdue_first';
  return 'overdue_second';
}

/**
 * Formats template details as a clean, copy-paste block for creators
 * who prefer manually creating templates in Meta WhatsApp Manager.
 */
export function formatTemplateForManualCopy(step: ReminderTemplateStep): {
  name: string;
  category: string;
  language: string;
  body: string;
} {
  const def = RECOMMENDED_TEMPLATES[step];
  return {
    name: def.templateName,
    category: def.category,
    language: def.language,
    body: def.bodyText,
  };
}
