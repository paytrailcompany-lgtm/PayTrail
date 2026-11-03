import { describe, it, expect } from 'vitest';
import {
  calculateDashboardKPIs,
  deriveTodayActionItems,
  getStartOfMonthString,
  type MetricMilestone,
  type MetricPayment,
  type MetricDeal,
  type MetricContact,
} from './dashboard-metrics';

describe('Dashboard Metrics Engine', () => {
  const today = '2026-11-03';

  it('calculates start of month correctly', () => {
    expect(getStartOfMonthString('2026-11-03')).toBe('2026-11-01');
    expect(getStartOfMonthString('2026-01-15')).toBe('2026-01-01');
  });

  it('accurately computes total outstanding, overdue, and monthly collection in paise', () => {
    const deals: MetricDeal[] = [
      {
        id: 'deal-1',
        brand_id: 'brand-1',
        campaign_name: 'Summer Tech Launch',
        total_amount_paise: 10000000, // ₹1,00,000
        status: 'pending',
        deal_date: '2026-10-01',
        payment_terms_days: 30,
      },
    ];

    const milestones: MetricMilestone[] = [
      // 1. Paid milestone (₹50,000)
      {
        id: 'm-1',
        deal_id: 'deal-1',
        label: 'advance',
        custom_label: null,
        amount_paise: 5000000,
        due_date: '2026-10-05',
        status: 'paid',
        paid_amount_paise: 5000000,
        paid_at: '2026-10-05',
      },
      // 2. Overdue milestone (₹30,000 due 2026-10-25)
      {
        id: 'm-2',
        deal_id: 'deal-1',
        label: 'on_posting',
        custom_label: null,
        amount_paise: 3000000,
        due_date: '2026-10-25',
        status: 'overdue',
        paid_amount_paise: 1000000, // partially paid ₹10,000, so ₹20,000 remaining
        paid_at: null,
      },
      // 3. Upcoming milestone (₹20,000 due 2026-11-20)
      {
        id: 'm-3',
        deal_id: 'deal-1',
        label: 'on_completion',
        custom_label: null,
        amount_paise: 2000000,
        due_date: '2026-11-20',
        status: 'pending',
        paid_amount_paise: 0,
        paid_at: null,
      },
    ];

    const payments: MetricPayment[] = [
      // Paid in previous month (October)
      { amount_paise: 5000000, paid_on: '2026-10-05' },
      // Paid this month (November 2nd)
      { amount_paise: 1000000, paid_on: '2026-11-02' },
    ];

    const kpis = calculateDashboardKPIs({ milestones, payments, deals, today });

    // Outstanding = m-2 remaining (20,000) + m-3 remaining (20,000) = ₹40,000 (4,000,000 paise)
    expect(kpis.totalOutstandingPaise).toBe(4000000);
    // Overdue = m-2 remaining = ₹20,000 (2,000,000 paise)
    expect(kpis.totalOverduePaise).toBe(2000000);
    expect(kpis.overdueCount).toBe(1);
    // Collected this month = only November payment = ₹10,000 (1,000,000 paise)
    expect(kpis.collectedThisMonthPaise).toBe(1000000);
    expect(kpis.activeDealsCount).toBe(1);
  });

  it('derives actionable "Today" items sorted by priority', () => {
    const deals: MetricDeal[] = [
      {
        id: 'deal-1',
        brand_id: 'brand-1',
        campaign_name: 'Diwali Campaign',
        total_amount_paise: 15000000,
        status: 'pending',
        deal_date: '2026-10-15',
        payment_terms_days: 15,
        brands: { id: 'brand-1', name: 'Zomato' },
      },
      {
        id: 'deal-2',
        brand_id: 'brand-2',
        campaign_name: 'Winter Launch',
        total_amount_paise: 8000000,
        status: 'pending',
        deal_date: '2026-10-20',
        payment_terms_days: 15,
        brands: { id: 'brand-2', name: 'Swiggy' },
      },
    ];

    const milestones: MetricMilestone[] = [
      // Disputed
      {
        id: 'm-disp',
        deal_id: 'deal-1',
        label: 'advance',
        custom_label: null,
        amount_paise: 5000000,
        due_date: '2026-10-20',
        status: 'disputed',
        paid_amount_paise: 0,
        paid_at: null,
      },
      // Overdue
      {
        id: 'm-overdue',
        deal_id: 'deal-1',
        label: 'on_posting',
        custom_label: null,
        amount_paise: 5000000,
        due_date: '2026-10-28',
        status: 'overdue',
        paid_amount_paise: 0,
        paid_at: null,
      },
      // Due today
      {
        id: 'm-today',
        deal_id: 'deal-2',
        label: 'advance',
        custom_label: null,
        amount_paise: 4000000,
        due_date: '2026-11-03', // same as today
        status: 'pending',
        paid_amount_paise: 0,
        paid_at: null,
      },
    ];

    // brand-1 has finance contact, brand-2 does NOT
    const contacts: MetricContact[] = [
      {
        id: 'c-1',
        brand_id: 'brand-1',
        role: 'finance',
        name: 'Finance Desk',
        email: 'accounts@zomato.com',
      },
    ];

    const actionItems = deriveTodayActionItems({ deals, milestones, contacts, today });

    // Verify order: 1. Disputed, 2. Overdue, 3. Due today, 4. Missing finance contact
    expect(actionItems.length).toBe(4);
    expect(actionItems[0].type).toBe('disputed');
    expect(actionItems[0].brandName).toBe('Zomato');
    expect(actionItems[1].type).toBe('overdue');
    expect(actionItems[2].type).toBe('due_today');
    expect(actionItems[3].type).toBe('missing_finance_contact');
    expect(actionItems[3].brandName).toBe('Swiggy');
  });

  it('returns empty action list when everything is settled and contacts exist', () => {
    const deals: MetricDeal[] = [
      {
        id: 'deal-1',
        brand_id: 'brand-1',
        campaign_name: 'Done Deal',
        total_amount_paise: 5000000,
        status: 'paid',
        deal_date: '2026-10-01',
        payment_terms_days: 0,
      },
    ];

    const milestones: MetricMilestone[] = [
      {
        id: 'm-1',
        deal_id: 'deal-1',
        label: 'advance',
        custom_label: null,
        amount_paise: 5000000,
        due_date: '2026-10-01',
        status: 'paid',
        paid_amount_paise: 5000000,
        paid_at: '2026-10-01',
      },
    ];

    const contacts: MetricContact[] = [
      {
        id: 'c-1',
        brand_id: 'brand-1',
        role: 'finance',
        name: 'Pooja Accounts',
        email: 'pooja@brand.com',
      },
    ];

    const items = deriveTodayActionItems({ deals, milestones, contacts, today });
    expect(items.length).toBe(0);
  });
});

