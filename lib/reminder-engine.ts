export interface ReminderStep {
  offset_days: number; // e.g. -3, 0, 3, 7, 14
  channel: 'email' | 'whatsapp' | 'email_whatsapp';
  template_id: string; // 'upcoming_due' | 'due_today' | 'overdue_mild' | 'overdue_firm' | 'overdue_final'
}

export const DEFAULT_REMINDER_STEPS: ReminderStep[] = [
  { offset_days: -3, channel: 'email', template_id: 'upcoming_due' },
  { offset_days: 0, channel: 'email', template_id: 'due_today' },
  { offset_days: 3, channel: 'email', template_id: 'overdue_mild' },
  { offset_days: 7, channel: 'email', template_id: 'overdue_firm' },
  { offset_days: 14, channel: 'email', template_id: 'overdue_final' },
];

export interface EngineMilestone {
  id: string;
  deal_id: string;
  label: string;
  custom_label: string | null;
  amount_paise: number;
  paid_amount_paise: number;
  due_date: string;
  status: string; // 'draft' | 'pending' | 'partially_paid' | 'overdue' | 'paid' | 'disputed'
  whatsapp_enabled?: boolean;
  reminder_channel?: 'email' | 'whatsapp' | 'email_whatsapp';
}

export interface EngineContact {
  id: string;
  brand_id: string;
  name: string;
  role: string; // 'finance' | 'manager' | 'agency' | 'marketing'
  email: string;
  phone?: string | null;
  is_opted_out?: boolean;
  whatsapp_consent_at?: string | null;
}

export interface SentReminderRecord {
  id: string;
  milestone_id: string;
  contact_id: string | null;
  scheduled_for: string;
  sent_at: string | null;
  status: string; // 'scheduled' | 'sent' | 'failed' | 'cancelled'
  template: string;
}

/**
 * Calculates the exact target date for a given due_date and offset_days
 */
export function calculateScheduledDate(dueDateStr: string, offsetDays: number): string {
  const parts = dueDateStr.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);

  const date = new Date(Date.UTC(year, month, day));
  date.setUTCDate(date.getUTCDate() + offsetDays);

  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');

  return `${y}-${m}-${d}`;
}

/**
 * Calculates the day difference between today and dueDate (today - dueDate)
 * Negative = due in the future
 * Zero = due today
 * Positive = overdue by N days
 */
export function getDaysDiff(todayStr: string, dueDateStr: string): number {
  const parseUTC = (str: string) => {
    const p = str.split('-');
    return Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
  };

  const todayMs = parseUTC(todayStr);
  const dueMs = parseUTC(dueDateStr);
  const diffMs = todayMs - dueMs;

  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates whether a reminder step should trigger for a milestone
 */
export function shouldTriggerReminder(params: {
  milestone: EngineMilestone;
  dealStatus: string;
  today: string;
  step: ReminderStep;
  existingReminders: SentReminderRecord[];
}): { shouldTrigger: boolean; reason: string } {
  const { milestone, dealStatus, today, step, existingReminders } = params;

  // 1. Paid check: Never send reminders for paid milestones or deals
  const isPaid =
    milestone.status === 'paid' ||
    dealStatus === 'paid' ||
    milestone.paid_amount_paise >= milestone.amount_paise;

  if (isPaid) {
    return { shouldTrigger: false, reason: 'Milestone is already paid' };
  }

  // 2. Dispute check: Pause reminders when milestone or deal is disputed
  const isDisputed = milestone.status === 'disputed' || dealStatus === 'disputed';
  if (isDisputed) {
    return { shouldTrigger: false, reason: 'Deal is under dispute — reminders are paused' };
  }

  // 3. Target schedule check
  const targetDate = calculateScheduledDate(milestone.due_date, step.offset_days);
  if (targetDate !== today) {
    return {
      shouldTrigger: false,
      reason: `Scheduled for ${targetDate}, today is ${today}`,
    };
  }

  // 4. Duplicate / Idempotency check: Don't send if a reminder was already sent for this milestone on this date or template
  const alreadySent = existingReminders.some(
    (r) =>
      r.milestone_id === milestone.id &&
      r.status === 'sent' &&
      (r.scheduled_for === targetDate || r.template === step.template_id)
  );

  if (alreadySent) {
    return { shouldTrigger: false, reason: 'Reminder already sent for this schedule step' };
  }

  return { shouldTrigger: true, reason: 'Ready to send' };
}

/**
 * Selects the optimal contact recipient according to PayTrail routing rules:
 * Priority 1: Finance contact (accounts / billing)
 * Priority 2: Brand manager
 * Priority 3: Agency contact
 * Priority 4: Marketing contact
 * Priority 5: Any contact with valid email
 */
export function selectBestContact(contacts: EngineContact[]): EngineContact | null {
  const validContacts = contacts.filter((c) => !c.is_opted_out && c.email && c.email.includes('@'));
  if (validContacts.length === 0) return null;

  // 1. Finance contact
  const finance = validContacts.find((c) => c.role === 'finance');
  if (finance) return finance;

  // 2. Manager contact
  const manager = validContacts.find((c) => c.role === 'manager');
  if (manager) return manager;

  // 3. Agency contact
  const agency = validContacts.find((c) => c.role === 'agency');
  if (agency) return agency;

  // 4. Marketing contact
  const marketing = validContacts.find((c) => c.role === 'marketing');
  if (marketing) return marketing;

  // 5. Fallback
  return validContacts[0];
}

/**
 * Selects the optimal contact recipient for WhatsApp reminders:
 * Requires valid phone number (at least 8 digits) and non-opted-out status.
 * Priority 1: Finance contact
 * Priority 2: Brand manager
 * Priority 3: Agency contact
 * Priority 4: Marketing contact
 * Priority 5: Any contact with valid phone
 */
export function selectBestWhatsAppContact(
  contacts: EngineContact[],
  options?: { requireConsent?: boolean }
): EngineContact | null {
  const requireConsent = options?.requireConsent ?? false;
  const validContacts = contacts.filter((c) => {
    if (c.is_opted_out) return false;
    if (requireConsent && !c.whatsapp_consent_at) return false;
    return Boolean(c.phone && c.phone.replace(/[^0-9]/g, '').length >= 8);
  });
  if (validContacts.length === 0) return null;

  const finance = validContacts.find((c) => c.role === 'finance');
  if (finance) return finance;

  const manager = validContacts.find((c) => c.role === 'manager');
  if (manager) return manager;

  const agency = validContacts.find((c) => c.role === 'agency');
  if (agency) return agency;

  const marketing = validContacts.find((c) => c.role === 'marketing');
  if (marketing) return marketing;

  return validContacts[0];
}

/**
 * Determines whether a given time (HH:mm) falls within designated quiet hours.
 * Handles both overnight windows (e.g. 20:00 to 09:00) and intraday windows.
 */
export function isWithinQuietHours(
  currentHHmm: string,
  startHHmm: string,
  endHHmm: string
): boolean {
  if (!currentHHmm || !startHHmm || !endHHmm) return false;

  const toMinutes = (time: string) => {
    const [h, m] = time.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const cur = toMinutes(currentHHmm);
  const start = toMinutes(startHHmm);
  const end = toMinutes(endHHmm);

  if (start > end) {
    // Overnight window (e.g. 20:00 to 09:00)
    return cur >= start || cur < end;
  }
  // Same-day window (e.g. 13:00 to 15:00)
  return cur >= start && cur < end;
}

/**
 * Determines template subject and tone based on offset days
 */
export function getReminderContentMeta(params: {
  offsetDays: number;
  campaignName: string;
  stageName: string;
  amountFormatted: string;
  daysDiff: number;
}): { subject: string; heading: string; tone: 'friendly' | 'due' | 'mild' | 'firm' | 'final' } {
  const { offsetDays, campaignName, stageName, amountFormatted, daysDiff } = params;

  if (offsetDays < 0) {
    return {
      subject: `Upcoming Payment: ${campaignName} - ${stageName} (${amountFormatted})`,
      heading: `Upcoming Payment Notice`,
      tone: 'friendly',
    };
  }

  if (offsetDays === 0) {
    return {
      subject: `Payment Due Today: ${campaignName} - ${stageName} (${amountFormatted})`,
      heading: `Settlement Due Today`,
      tone: 'due',
    };
  }

  if (offsetDays <= 3) {
    return {
      subject: `Payment Follow-up: ${campaignName} - ${stageName} (${amountFormatted})`,
      heading: `Payment Overdue by ${daysDiff} Days`,
      tone: 'mild',
    };
  }

  if (offsetDays <= 7) {
    return {
      subject: `Urgent: Overdue Payment Notice - ${campaignName} (${amountFormatted})`,
      heading: `Overdue Payment Notice (${daysDiff} Days Late)`,
      tone: 'firm',
    };
  }

  return {
    subject: `FINAL NOTICE: Overdue Settlement - ${campaignName} (${amountFormatted})`,
    heading: `Final Notice of Outstanding Receivables (${daysDiff} Days Late)`,
    tone: 'final',
  };
}

