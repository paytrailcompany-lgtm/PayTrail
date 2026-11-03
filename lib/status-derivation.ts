import type { MilestoneStatus, DealStatus } from './types/database';

export interface MilestoneStatusContext {
  amount_paise: number;
  paid_amount_paise: number;
  due_date: string; // YYYY-MM-DD
  is_disputed?: boolean;
}

export interface DealStatusContext {
  milestones: Array<{
    status: MilestoneStatus;
    amount_paise: number;
    paid_amount_paise: number;
    due_date: string;
  }>;
  manualStatus?: DealStatus;
}

/**
 * Returns today's date in YYYY-MM-DD format for a given timezone
 */
export function getTodayDateString(timeZone = 'Asia/Kolkata'): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now); // en-CA formats as YYYY-MM-DD
}

/**
 * Pure function to derive milestone status:
 * 1. If disputed -> 'disputed'
 * 2. If paid_amount >= amount -> 'paid'
 * 3. If paid_amount > 0 and paid_amount < amount -> 'partially_paid'
 * 4. If unpaid and due_date < today -> 'overdue'
 * 5. Otherwise -> 'pending'
 */
export function deriveMilestoneStatus(
  ctx: MilestoneStatusContext,
  today: string = getTodayDateString()
): MilestoneStatus {
  if (ctx.is_disputed) {
    return 'disputed';
  }

  if (ctx.paid_amount_paise >= ctx.amount_paise) {
    return 'paid';
  }

  if (ctx.paid_amount_paise > 0) {
    return 'partially_paid';
  }

  // Check if past due date
  if (ctx.due_date < today) {
    return 'overdue';
  }

  return 'pending';
}

/**
 * Pure function to derive deal status from its milestones:
 * 1. If any milestone is 'disputed' -> 'disputed'
 * 2. If all milestones are 'paid' -> 'paid'
 * 3. If any milestone is 'overdue' -> 'overdue'
 * 4. If any milestone is 'partially_paid' or 'paid' (and not all paid) -> 'partially_paid'
 * 5. If all milestones are pending -> 'pending' (or preserves 'draft' / 'sent' if provided)
 */
export function deriveDealStatus(
  ctx: DealStatusContext,
  currentStatus: DealStatus = 'pending',
  today: string = getTodayDateString()
): DealStatus {
  if (!ctx.milestones || ctx.milestones.length === 0) {
    return currentStatus;
  }

  // Derive statuses of all milestones with today's date
  const derivedStatuses = ctx.milestones.map((m) =>
    deriveMilestoneStatus(
      {
        amount_paise: m.amount_paise,
        paid_amount_paise: m.paid_amount_paise,
        due_date: m.due_date,
        is_disputed: m.status === 'disputed',
      },
      today
    )
  );

  // 1. Any dispute takes precedence to pause reminders and flag attention
  if (derivedStatuses.some((s) => s === 'disputed')) {
    return 'disputed';
  }

  // 2. All paid
  if (derivedStatuses.every((s) => s === 'paid')) {
    return 'paid';
  }

  // 3. Any overdue and unpaid
  if (derivedStatuses.some((s) => s === 'overdue')) {
    return 'overdue';
  }

  // 4. Any payments collected
  if (
    derivedStatuses.some((s) => s === 'partially_paid' || s === 'paid')
  ) {
    return 'partially_paid';
  }

  // 5. If still in draft or sent, preserve that context, otherwise pending
  if (currentStatus === 'draft' || currentStatus === 'sent') {
    return currentStatus;
  }

  return 'pending';
}

