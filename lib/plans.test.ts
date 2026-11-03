import { describe, it, expect } from 'vitest';
import { PRICING_PLANS, COMPARISON_TABLE } from './plans';

describe('Pricing Plans Configuration', () => {
  it('defines all three core plans (free, basic, intermediate)', () => {
    expect(PRICING_PLANS.free).toBeDefined();
    expect(PRICING_PLANS.basic).toBeDefined();
    expect(PRICING_PLANS.intermediate).toBeDefined();
  });

  it('marks basic (middle plan) as the popular plan', () => {
    expect(PRICING_PLANS.basic.popular).toBe(true);
    expect(PRICING_PLANS.intermediate.popular).toBe(false);
  });

  it('provides approx 2 months free discount on yearly billing', () => {
    // Basic: 299 * 12 = 3588, yearly = 2990 (saves ~600, ~2 months)
    const basicYearlySavings = PRICING_PLANS.basic.priceMonthlyINR * 12 - PRICING_PLANS.basic.priceYearlyINR;
    expect(basicYearlySavings).toBeGreaterThan(500);

    // Intermediate: 599 * 12 = 7188, yearly = 5990 (saves ~1200, ~2 months)
    const intermediateSavings = PRICING_PLANS.intermediate.priceMonthlyINR * 12 - PRICING_PLANS.intermediate.priceYearlyINR;
    expect(intermediateSavings).toBeGreaterThan(1000);
  });

  it('has valid comparison categories and feature items', () => {
    expect(COMPARISON_TABLE.length).toBeGreaterThan(2);
    for (const cat of COMPARISON_TABLE) {
      expect(cat.features.length).toBeGreaterThan(0);
      for (const feat of cat.features) {
        expect(feat.name).toBeTruthy();
        expect(feat.free).toBeDefined();
        expect(feat.basic).toBeDefined();
        expect(feat.intermediate).toBeDefined();
      }
    }
  });
});
