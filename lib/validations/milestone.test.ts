import { describe, it, expect } from 'vitest';
import {
  dealMilestonesSchema,
  calculateMilestonePreset,
} from './milestone';
import { rupeesToPaise } from '../utils';

describe('Milestones Validation & Presets', () => {
  const dealId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
  const dealTotalPaise = 15000000; // ₹1,50,000

  it('calculates 50/50 preset accurately summing to total', () => {
    const milestones = calculateMilestonePreset('50_50', dealTotalPaise, '2026-11-03');
    expect(milestones).toHaveLength(2);
    expect(milestones[0].label).toBe('advance');
    expect(milestones[0].amountRupees).toBe(75000);
    expect(milestones[1].label).toBe('on_posting');
    expect(milestones[1].amountRupees).toBe(75000);

    const validation = dealMilestonesSchema.safeParse({
      dealId,
      dealTotalPaise,
      milestones,
    });
    expect(validation.success).toBe(true);
  });

  it('calculates 30/40/30 preset accurately summing to total', () => {
    const milestones = calculateMilestonePreset('30_40_30', dealTotalPaise, '2026-11-03');
    expect(milestones).toHaveLength(3);
    expect(milestones[0].amountRupees).toBe(45000); // 30%
    expect(milestones[1].amountRupees).toBe(60000); // 40%
    expect(milestones[2].amountRupees).toBe(45000); // 30%

    const totalCalculatedPaise = milestones.reduce(
      (sum, m) => sum + rupeesToPaise(m.amountRupees),
      0
    );
    expect(totalCalculatedPaise).toBe(dealTotalPaise);

    const validation = dealMilestonesSchema.safeParse({
      dealId,
      dealTotalPaise,
      milestones,
    });
    expect(validation.success).toBe(true);
  });

  it('handles odd total amounts without losing paise (e.g. ₹1,00,001)', () => {
    const oddDealTotalPaise = 10000100; // ₹1,00,001
    const milestones = calculateMilestonePreset('30_40_30', oddDealTotalPaise, '2026-11-03');

    const totalCalculatedPaise = milestones.reduce(
      (sum, m) => sum + rupeesToPaise(m.amountRupees),
      0
    );
    expect(totalCalculatedPaise).toBe(oddDealTotalPaise);

    const validation = dealMilestonesSchema.safeParse({
      dealId,
      dealTotalPaise: oddDealTotalPaise,
      milestones,
    });
    expect(validation.success).toBe(true);
  });

  it('rejects milestone splits that do not sum to deal total', () => {
    const invalidMilestones = [
      {
        label: 'advance' as const,
        amountRupees: 50000,
        dueDate: '2026-11-03',
        status: 'pending' as const,
      },
      {
        label: 'on_posting' as const,
        amountRupees: 50000, // Total is ₹1,00,000, but deal is ₹1,50,000
        dueDate: '2026-11-18',
        status: 'pending' as const,
      },
    ];

    const validation = dealMilestonesSchema.safeParse({
      dealId,
      dealTotalPaise,
      milestones: invalidMilestones,
    });

    expect(validation.success).toBe(false);
    if (!validation.success) {
      expect(validation.error.issues[0].message).toContain('does not match the deal total');
    }
  });
});
