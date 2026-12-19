import { describe, it, expect } from 'vitest';
import { DEAL_TEMPLATES, getDealTemplateById } from '@/lib/deal-templates';
import {
  BRAND_RELIABILITY_SCORE_ENABLED,
  computeAverageDaysToPayByBrand,
  computeOverdueAgingBuckets,
  computeYearlyIncomeAndTdsSummary,
  escapeCsvCell,
  exportIncomeSummaryToCsv,
} from '@/lib/insights';
import { evaluateOnboardingChecklist } from '@/lib/onboarding-checklist';

describe('Phase 3: Stickiness Modules', () => {
  it('provides 4 deal templates whose milestone splits sum exactly to 100%', () => {
    expect(DEAL_TEMPLATES.length).toBe(4);
    for (const tpl of DEAL_TEMPLATES) {
      const sum = tpl.defaultMilestoneSplit.reduce((acc, m) => acc + m.percent, 0);
      expect(sum, `Template ${tpl.id} split must equal 100%`).toBe(100);
      expect(tpl.defaultPaymentTermsDays).toBeGreaterThan(0);
    }
    expect(getDealTemplateById('reel')?.defaultPaymentTermsDays).toBe(15);
  });

  it('keeps Brand Payment Reliability Score hidden behind feature flag', () => {
    expect(BRAND_RELIABILITY_SCORE_ENABLED).toBe(false);
  });

  it('computes average days to pay per brand and overdue aging buckets accurately', () => {
    const avg = computeAverageDaysToPayByBrand([
      { brandId: 'b1', brandName: 'Nova', dueDate: '2026-11-01', paidDate: '2026-11-05' },
      { brandId: 'b1', brandName: 'Nova', dueDate: '2026-11-10', paidDate: '2026-11-12' },
      { brandId: 'b2', brandName: 'Aura', dueDate: '2026-11-10', paidDate: '2026-11-08' },
    ]);
    expect(avg.find((b) => b.brandId === 'b1')?.averageDaysFromDue).toBe(3);
    expect(avg.find((b) => b.brandId === 'b2')?.averageDaysFromDue).toBe(-2);

    const aging = computeOverdueAgingBuckets(
      [
        { dueDate: '2026-12-17', remainingPaise: 1000, status: 'overdue' }, // 3 days
        { dueDate: '2026-12-10', remainingPaise: 2000, status: 'overdue' }, // 10 days
        { dueDate: '2026-11-30', remainingPaise: 3000, status: 'overdue' }, // 20 days
        { dueDate: '2026-11-01', remainingPaise: 4000, status: 'overdue' }, // 49 days
        { dueDate: '2026-12-25', remainingPaise: 5000, status: 'pending' }, // future
        { dueDate: '2026-11-01', remainingPaise: 9000, status: 'paid' }, // paid
      ],
      '2026-12-20'
    );
    expect(aging.days0to7Paise).toBe(1000);
    expect(aging.days8to14Paise).toBe(2000);
    expect(aging.days15to30Paise).toBe(3000);
    expect(aging.days31PlusPaise).toBe(4000);
    expect(aging.totalOverduePaise).toBe(10000);
  });

  it('computes yearly income & TDS summary and neutralizes CSV formula injection', () => {
    const rows = [
      {
        invoiceNumber: 'INV-2026-001',
        issueDate: '2026-04-10',
        brandName: '=CMD|calc',
        subtotalPaise: 10000000,
        gstPaise: 1800000,
        tdsRate: 10,
        tdsPaise: 1000000,
        netPayablePaise: 10800000,
        status: 'paid',
      },
    ];
    const summary = computeYearlyIncomeAndTdsSummary(rows);
    expect(summary.subtotalPaise).toBe(10000000);
    expect(summary.gstPaise).toBe(1800000);
    expect(summary.tdsPaise).toBe(1000000);
    expect(summary.netPayablePaise).toBe(10800000);

    expect(escapeCsvCell('=1+1')).toBe('"\'=1+1"');
    const csv = exportIncomeSummaryToCsv(rows);
    expect(csv).toContain('"\'=CMD|calc"');
    expect(csv).toContain('"108000.00"');
  });

  it('evaluates first-run onboarding checklist progress accurately', () => {
    const res = evaluateOnboardingChecklist({
      hasProfileAndPayout: true,
      dealCount: 2,
      invoiceCount: 1,
      reminderCount: 0,
      hasConnectedWhatsApp: false,
    });
    expect(res.totalCount).toBe(5);
    expect(res.completedCount).toBe(3);
    expect(res.percentComplete).toBe(60);
  });
});
