import { describe, it, expect } from 'vitest';
import { DEMO_SAMPLE_DEALS, computeDemoDashboardSummary } from '@/lib/demo-sample-data';
import { PRICING_PLANS, COMPARISON_TABLE } from '@/lib/plans';
import { DEFAULT_REMINDER_STEPS, selectBestWhatsAppContact, type EngineContact } from '@/lib/reminder-engine';
import { formatDate } from '@/lib/utils';

describe('Phase 1 Consistency Checks', () => {
  it('reconciles demo dashboard summary totals exactly with visible sample deals', () => {
    const summary = computeDemoDashboardSummary(DEMO_SAMPLE_DEALS);
    const paidSum = DEMO_SAMPLE_DEALS.filter((d) => d.status === 'paid').reduce(
      (sum, d) => sum + d.amountPaise,
      0
    );
    const pendingSum = DEMO_SAMPLE_DEALS.filter((d) => d.status === 'pending').reduce(
      (sum, d) => sum + d.amountPaise,
      0
    );
    const overdueSum = DEMO_SAMPLE_DEALS.filter((d) => d.status === 'overdue').reduce(
      (sum, d) => sum + d.amountPaise,
      0
    );

    expect(summary.totalDeals).toBe(DEMO_SAMPLE_DEALS.length);
    expect(summary.collectedPaise).toBe(paidSum);
    expect(summary.overduePaise).toBe(overdueSum);
    expect(summary.outstandingPaise).toBe(pendingSum + overdueSum);
  });

  it('keeps AI Idea Generator consistently Pro-only across PRICING_PLANS and COMPARISON_TABLE', () => {
    expect(PRICING_PLANS.free.studio.ideasPerMonth).toBe(0);
    expect(PRICING_PLANS.basic.studio.ideasPerMonth).toBe(0);
    expect(PRICING_PLANS.pro.studio.ideasPerMonth).toBeGreaterThan(0);

    const studioCat = COMPARISON_TABLE.find((c) => c.category === 'Viral Content Studio');
    const ideaRow = studioCat?.features.find((f) => f.name.includes('Idea Generator'));
    expect(ideaRow?.free).toBe(false);
    expect(ideaRow?.basic).toBe(false);
    expect(ideaRow?.pro).toBe(`${PRICING_PLANS.pro.studio.ideasPerMonth} / month`);
  });

  it('uses canonical default reminder cadence (-3, 0, +3, +7, +14)', () => {
    expect(DEFAULT_REMINDER_STEPS.map((s) => s.offset_days)).toEqual([-3, 0, 3, 7, 14]);
  });

  it('excludes opted-out contacts from WhatsApp reminder selection', () => {
    const contacts: EngineContact[] = [
      {
        id: '1',
        brand_id: 'b1',
        name: 'Finance Opted Out',
        role: 'finance',
        email: 'fin@brand.com',
        phone: '+919876543210',
        is_opted_out: true,
      },
      {
        id: '2',
        brand_id: 'b1',
        name: 'Manager Active',
        role: 'manager',
        email: 'mgr@brand.com',
        phone: '+919123456789',
        is_opted_out: false,
      },
    ];
    expect(selectBestWhatsAppContact(contacts)?.id).toBe('2');
  });

  it('formats dates consistently in IST (Asia/Kolkata)', () => {
    // 2026-11-05T20:00:00Z is 2026-11-06 01:30 AM IST
    expect(formatDate('2026-11-05T20:00:00Z', 'Asia/Kolkata')).toContain('06 Nov 2026');
  });
});
