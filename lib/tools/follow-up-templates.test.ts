import { describe, it, expect } from 'vitest';
import {
  calculateLateFee,
  generateFollowUpTemplates,
  type LateFeeCalculationInput,
} from './follow-up-templates';

describe('Late Fee & Follow-up Template Engine', () => {
  it('returns zero fee when payment is not yet overdue', () => {
    const input: LateFeeCalculationInput = {
      invoiceAmountINR: 50000,
      dueDate: '2026-11-20',
      todayDate: '2026-11-05',
      rateType: 'percent_per_month',
      rateValue: 1.5,
    };

    const res = calculateLateFee(input);

    expect(res.daysLate).toBe(0);
    expect(res.suggestedLateFeeINR).toBe(0);
    expect(res.totalPayableINR).toBe(50000);
  });

  it('calculates 1.5% monthly late fee prorated for 30 overdue days', () => {
    const input: LateFeeCalculationInput = {
      invoiceAmountINR: 100000,
      dueDate: '2026-10-01',
      todayDate: '2026-10-31',
      rateType: 'percent_per_month',
      rateValue: 1.5, // 1.5% per month
    };

    const res = calculateLateFee(input);

    expect(res.daysLate).toBe(30);
    // 100,000 * 1.5% * (30/30) = 1,500
    expect(res.suggestedLateFeeINR).toBe(1500);
    expect(res.totalPayableINR).toBe(101500);
  });

  it('calculates 18% annual late fee (MSME interest) for 60 overdue days', () => {
    const input: LateFeeCalculationInput = {
      invoiceAmountINR: 100000,
      dueDate: '2026-08-01',
      todayDate: '2026-09-30', // exactly 60 days
      rateType: 'percent_per_year',
      rateValue: 18,
    };

    const res = calculateLateFee(input);

    expect(res.daysLate).toBe(60);
    // 100,000 * 0.18 * (60 / 365) = 2958.90
    expect(res.suggestedLateFeeINR).toBeCloseTo(2958.9, 1);
    expect(res.totalPayableINR).toBeCloseTo(102958.9, 1);
  });

  it('calculates flat daily penalty fee (e.g. ₹250/day)', () => {
    const input: LateFeeCalculationInput = {
      invoiceAmountINR: 75000,
      dueDate: '2026-10-25',
      todayDate: '2026-11-04',
      rateType: 'flat_per_day',
      rateValue: 250,
    };

    const res = calculateLateFee(input);

    expect(res.daysLate).toBe(10);
    // 10 days * 250 = 2,500
    expect(res.suggestedLateFeeINR).toBe(2500);
    expect(res.totalPayableINR).toBe(77500);
  });

  it('generates 3 calibrated communication templates (friendly, formal, finalDemand)', () => {
    const calc = calculateLateFee({
      invoiceAmountINR: 50000,
      dueDate: '2026-10-15',
      todayDate: '2026-11-04',
      rateType: 'percent_per_month',
      rateValue: 1.5,
    });

    const templates = generateFollowUpTemplates({
      creatorName: 'Aarav Patel',
      brandName: 'Zomato Marketing Team',
      invoiceNumber: 'INV-2026-088',
      calculation: calc,
    });

    expect(templates.friendly).toBeDefined();
    expect(templates.formal).toBeDefined();
    expect(templates.finalDemand).toBeDefined();

    // Friendly tone checks
    expect(templates.friendly.emailSubject).toContain('Friendly follow-up');
    expect(templates.friendly.emailSubject).toContain('INV-2026-088');
    expect(templates.friendly.emailBody).toContain('Aarav Patel');
    expect(templates.friendly.emailBody).toContain('Zomato Marketing Team');
    expect(templates.friendly.whatsappMessage).toContain('INV-2026-088');

    // Formal tone checks
    expect(templates.formal.emailSubject).toContain('Overdue Settlement');
    expect(templates.formal.emailBody).toContain('days overdue');

    // Final demand tone checks
    expect(templates.finalDemand.emailSubject).toContain('FINAL NOTICE');
    expect(templates.finalDemand.emailBody).toContain('escalate');

    // Legal disclaimer
    expect(templates.legalDisclaimer).toContain('Late fee enforceability depends on your contract terms');
  });
});
