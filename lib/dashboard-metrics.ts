export interface MetricMilestone {
  id: string;
  deal_id: string;
  label: string;
  custom_label: string | null;
  amount_paise: number;
  due_date: string;
  status: string;
  paid_amount_paise: number;
  paid_at: string | null;
}

export interface MetricPayment {
  amount_paise: number;
  paid_on: string;
}

export interface MetricDeal {
  id: string;
  brand_id: string;
  campaign_name: string;
  total_amount_paise: number;
  status: string;
  deal_date: string;
  payment_terms_days: number;
  brands?: {
    id: string;
    name: string;
    category?: string;
  } | null;
}

export interface MetricContact {
  id: string;
  brand_id: string;
  role: string;
  name: string;
  email: string;
}

export interface DashboardKPIs {
  totalOutstandingPaise: number;
  totalOverduePaise: number;
  collectedThisMonthPaise: number;
  overdueCount: number;
  activeDealsCount: number;
}

export type ActionItemType = 'disputed' | 'overdue' | 'due_today' | 'missing_finance_contact';

export interface TodayActionItem {
  id: string;
  type: ActionItemType;
  priority: number;
  dealId: string;
  brandName: string;
  campaignName: string;
  milestoneId?: string;
  stageName?: string;
  amountPaise?: number;
  dueDate?: string;
  daysDiff?: number;
  title: string;
  description: string;
  actionUrl: string;
  actionLabel: string;
}

/**
 * Get start of current month in YYYY-MM-01 format
 */
export function getStartOfMonthString(today: string): string {
  const parts = today.split('-');
  return `${parts[0]}-${parts[1]}-01`;
}

/**
 * Calculates financial KPIs for creator dashboard
 */
export function calculateDashboardKPIs(params: {
  milestones: MetricMilestone[];
  payments: MetricPayment[];
  deals: MetricDeal[];
  today: string;
}): DashboardKPIs {
  const { milestones, payments, deals, today } = params;
  const startOfMonth = getStartOfMonthString(today);

  let totalOutstandingPaise = 0;
  let totalOverduePaise = 0;
  let overdueCount = 0;

  for (const m of milestones) {
    const remaining = Math.max(0, m.amount_paise - (m.paid_amount_paise || 0));
    const isPaid = m.status === 'paid' || remaining === 0;

    if (!isPaid) {
      totalOutstandingPaise += remaining;

      const isOverdue = m.status === 'overdue' || m.due_date < today;
      if (isOverdue) {
        totalOverduePaise += remaining;
        overdueCount += 1;
      }
    }
  }

  let collectedThisMonthPaise = 0;
  for (const p of payments) {
    if (p.paid_on >= startOfMonth) {
      collectedThisMonthPaise += p.amount_paise;
    }
  }

  const activeDealsCount = deals.filter(
    (d) => d.status !== 'paid' && d.status !== 'disputed'
  ).length;

  return {
    totalOutstandingPaise,
    totalOverduePaise,
    collectedThisMonthPaise,
    overdueCount,
    activeDealsCount,
  };
}

/**
 * Derives actionable "Today" items requiring creator attention
 */
export function deriveTodayActionItems(params: {
  deals: MetricDeal[];
  milestones: MetricMilestone[];
  contacts: MetricContact[];
  today: string;
}): TodayActionItem[] {
  const { deals, milestones, contacts, today } = params;
  const items: TodayActionItem[] = [];

  const dealMap = new Map(deals.map((d) => [d.id, d]));

  // Brand finance contacts lookup
  const brandsWithFinanceContact = new Set(
    contacts.filter((c) => c.role === 'finance').map((c) => c.brand_id)
  );

  // 1. Check for Disputed milestones or deals
  for (const m of milestones) {
    if (m.status === 'disputed') {
      const deal = dealMap.get(m.deal_id);
      const stageName =
        m.label === 'custom'
          ? m.custom_label || 'Custom Stage'
          : m.label.replace(/_/g, ' ').toUpperCase();

      items.push({
        id: `disputed-${m.id}`,
        type: 'disputed',
        priority: 1,
        dealId: m.deal_id,
        brandName: deal?.brands?.name || 'Brand Sponsor',
        campaignName: deal?.campaign_name || 'Campaign',
        milestoneId: m.id,
        stageName,
        amountPaise: m.amount_paise,
        title: `Disputed Milestone: ${stageName}`,
        description: `Brand sponsor raised a dispute on this ${stageName} stage. Automated reminders are paused.`,
        actionUrl: `/deals/${m.deal_id}`,
        actionLabel: 'Resolve Dispute',
      });
    }
  }

  // 2. Check for Overdue milestones (due_date < today and unpaid)
  for (const m of milestones) {
    const remaining = Math.max(0, m.amount_paise - (m.paid_amount_paise || 0));
    const isUnpaid = m.status !== 'paid' && remaining > 0;
    const isOverdue = (m.status === 'overdue' || m.due_date < today) && m.status !== 'disputed';

    if (isUnpaid && isOverdue) {
      const deal = dealMap.get(m.deal_id);
      const stageName =
        m.label === 'custom'
          ? m.custom_label || 'Custom Stage'
          : m.label.replace(/_/g, ' ').toUpperCase();

      const dueDateObj = new Date(m.due_date);
      const todayObj = new Date(today);
      const diffTime = Math.abs(todayObj.getTime() - dueDateObj.getTime());
      const daysOverdue = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

      items.push({
        id: `overdue-${m.id}`,
        type: 'overdue',
        priority: 2,
        dealId: m.deal_id,
        brandName: deal?.brands?.name || 'Brand Sponsor',
        campaignName: deal?.campaign_name || 'Campaign',
        milestoneId: m.id,
        stageName,
        amountPaise: remaining,
        dueDate: m.due_date,
        daysDiff: daysOverdue,
        title: `Payment Overdue by ${daysOverdue} day${daysOverdue > 1 ? 's' : ''}`,
        description: `${stageName} payment is past due date. Follow up with finance contact.`,
        actionUrl: `/deals/${m.deal_id}`,
        actionLabel: 'View & Chase',
      });
    }
  }

  // 3. Check for milestones Due Today
  for (const m of milestones) {
    const remaining = Math.max(0, m.amount_paise - (m.paid_amount_paise || 0));
    const isUnpaid = m.status !== 'paid' && remaining > 0;

    if (isUnpaid && m.due_date === today && m.status !== 'disputed') {
      const deal = dealMap.get(m.deal_id);
      const stageName =
        m.label === 'custom'
          ? m.custom_label || 'Custom Stage'
          : m.label.replace(/_/g, ' ').toUpperCase();

      items.push({
        id: `today-${m.id}`,
        type: 'due_today',
        priority: 3,
        dealId: m.deal_id,
        brandName: deal?.brands?.name || 'Brand Sponsor',
        campaignName: deal?.campaign_name || 'Campaign',
        milestoneId: m.id,
        stageName,
        amountPaise: remaining,
        dueDate: m.due_date,
        title: `Payment Due Today: ${stageName}`,
        description: `Settlement due date is today. Scheduled reminder will trigger today.`,
        actionUrl: `/deals/${m.deal_id}`,
        actionLabel: 'Check Status',
      });
    }
  }

  // 4. Check for active deals missing finance contact
  for (const deal of deals) {
    if (deal.status !== 'paid' && !brandsWithFinanceContact.has(deal.brand_id)) {
      items.push({
        id: `no-finance-${deal.id}`,
        type: 'missing_finance_contact',
        priority: 4,
        dealId: deal.id,
        brandName: deal.brands?.name || 'Brand Sponsor',
        campaignName: deal.campaign_name,
        title: `Missing Finance Contact: ${deal.brands?.name || 'Brand'}`,
        description: `Automated payment reminders route directly to finance. Add a finance contact for this sponsor.`,
        actionUrl: `/brands/${deal.brand_id}`,
        actionLabel: 'Add Contact',
      });
    }
  }

  // Sort by priority (1: Disputed, 2: Overdue, 3: Due Today, 4: Missing Finance Contact)
  return items.sort((a, b) => a.priority - b.priority);
}

