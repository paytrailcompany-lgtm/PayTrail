import { describe, it, expect } from 'vitest';
import {
  COMMON_TDS_RATES,
  calculateCreatorTds,
  type TdsCalculationInput,
} from './tax-rates';

describe('Creator Tax Rates & TDS Engine', () => {
  it('contains expected standard sections (194J, 194C, 194O)', () => {
    const section194J = COMMON_TDS_RATES.find((r) => r.id === '194J_10');
    expect(section194J).toBeDefined();
    expect(section194J?.ratePercent).toBe(10);
    expect(section194J?.thresholdINR).toBe(30000);

    const section194CIndiv = COMMON_TDS_RATES.find((r) => r.id === '194C_individual_1');
    expect(section194CIndiv).toBeDefined();
    expect(section194CIndiv?.ratePercent).toBe(1);

    const section194CComp = COMMON_TDS_RATES.find((r) => r.id === '194C_company_2');
    expect(section194CComp).toBeDefined();
    expect(section194CComp?.ratePercent).toBe(2);

    const section194O = COMMON_TDS_RATES.find((r) => r.id === '194O_1');
    expect(section194O).toBeDefined();
    expect(section194O?.ratePercent).toBe(1);
  });

  it('calculates Section 194J 10% TDS with 18% GST adhering to CBDT Circular 23/2017', () => {
    // Deal base amount: ₹1,00,000
    const input: TdsCalculationInput = {
      dealAmountINR: 100000,
      tdsRatePercent: 10,
      gstRatePercent: 18,
    };

    const res = calculateCreatorTds(input);

    expect(res.dealAmountINR).toBe(100000);
    expect(res.gstRatePercent).toBe(18);
    expect(res.gstAmountINR).toBe(18000);
    expect(res.totalInvoiceAmountINR).toBe(118000);

    // Crucial rule: TDS 10% is calculated on base ₹100,000 (NOT on ₹118,000)
    expect(res.tdsAmountINR).toBe(10000);

    // Bank take-home = ₹118,000 - ₹10,000 = ₹108,000
    expect(res.expectedBankPayoutINR).toBe(108000);
    expect(res.isAboveThreshold).toBe(true);
    expect(res.thresholdINR).toBe(30000);
    expect(res.cbdtRuleNote).toContain('Circular 23/2017');
    expect(res.caDisclaimer).toContain('Chartered Accountant');
  });

  it('calculates take-home correctly for GST-exempt creators', () => {
    const input: TdsCalculationInput = {
      dealAmountINR: 50000,
      tdsRatePercent: 10,
      gstRatePercent: 0,
    };

    const res = calculateCreatorTds(input);

    expect(res.gstAmountINR).toBe(0);
    expect(res.totalInvoiceAmountINR).toBe(50000);
    expect(res.tdsAmountINR).toBe(5000);
    expect(res.expectedBankPayoutINR).toBe(45000);
  });

  it('calculates contractor rate under Section 194C (1% for individuals)', () => {
    const input: TdsCalculationInput = {
      dealAmountINR: 200000,
      tdsRatePercent: 1,
      gstRatePercent: 18,
    };

    const res = calculateCreatorTds(input);

    expect(res.gstAmountINR).toBe(36000);
    expect(res.totalInvoiceAmountINR).toBe(236000);
    // 1% of 200,000 = 2,000
    expect(res.tdsAmountINR).toBe(2000);
    expect(res.expectedBankPayoutINR).toBe(234000);
  });

  it('flags deals below the ₹30,000 annual exemption threshold', () => {
    const input: TdsCalculationInput = {
      dealAmountINR: 20000,
      tdsRatePercent: 10,
      gstRatePercent: 0,
    };

    const res = calculateCreatorTds(input);

    expect(res.isAboveThreshold).toBe(false);
  });

  it('safely handles zero or negative inputs', () => {
    const res = calculateCreatorTds({
      dealAmountINR: -500,
      tdsRatePercent: -2,
      gstRatePercent: -18,
    });

    expect(res.dealAmountINR).toBe(0);
    expect(res.tdsAmountINR).toBe(0);
    expect(res.expectedBankPayoutINR).toBe(0);
  });
});
