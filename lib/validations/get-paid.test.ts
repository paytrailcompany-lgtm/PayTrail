import { describe, it, expect } from 'vitest';
import {
  validateHandleString,
  getPaidSettingsSchema,
  workInquirySchema,
  rateCardItemSchema,
  RESERVED_HANDLES,
} from './get-paid';

describe('Get Paid Link Page Validations & Handle Rules', () => {
  it('approves clean creator handles', () => {
    expect(validateHandleString('rohit_sharma').valid).toBe(true);
    expect(validateHandleString('tanmay-bhat').valid).toBe(true);
    expect(validateHandleString('techburner99').valid).toBe(true);
  });

  it('blocks handles that are too short or too long', () => {
    expect(validateHandleString('ab').valid).toBe(false);
    expect(validateHandleString('a'.repeat(31)).valid).toBe(false);
  });

  it('rejects handles starting or ending with symbols or containing spaces', () => {
    expect(validateHandleString('-rohit').valid).toBe(false);
    expect(validateHandleString('rohit-').valid).toBe(false);
    expect(validateHandleString('rohit sharma').valid).toBe(false);
    expect(validateHandleString('rohit@media').valid).toBe(false);
  });

  it('blocks reserved system handles', () => {
    for (const reserved of ['admin', 'dashboard', 'settings', 'tools', 'paytrail', 'login', 'signup']) {
      const res = validateHandleString(reserved);
      expect(res.valid).toBe(false);
      expect(res.error).toContain('reserved');
    }
  });

  it('blocks offensive terms', () => {
    expect(validateHandleString('scam_agency').valid).toBe(false);
    expect(validateHandleString('fuck_brand').valid).toBe(false);
  });

  it('validates rate card items', () => {
    const valid = rateCardItemSchema.safeParse({
      id: 'item-1',
      title: 'Dedicated YouTube Video',
      description: 'Full 8-10 minute integration',
      startingPriceINR: 75000,
      deliverables: '1 video + 1 pinned comment',
    });
    expect(valid.success).toBe(true);

    const invalid = rateCardItemSchema.safeParse({
      id: '',
      title: 'X',
      startingPriceINR: -500,
    });
    expect(invalid.success).toBe(false);
  });

  it('validates full creator settings payload', () => {
    const res = getPaidSettingsSchema.safeParse({
      handle: 'sharma_media',
      displayName: 'Sharma Media',
      bio: 'Tech & Lifestyle Creator based in Mumbai',
      upiId: 'sharma@okhdfcbank',
      showUpi: true,
      rateCard: [
        {
          id: '1',
          title: 'Instagram Reel',
          startingPriceINR: 35000,
        },
      ],
      noindex: false,
      hideBranding: false,
      isEnabled: true,
    });
    expect(res.success).toBe(true);
  });

  it('validates work inquiry submissions with Turnstile token', () => {
    const valid = workInquirySchema.safeParse({
      brandName: 'Puma India',
      contactName: 'Ananya Roy',
      contactEmail: 'ananya@puma.com',
      budgetINR: 150000,
      message: 'Looking to sponsor 2 dedicated videos for Q3 brand launch.',
      turnstileToken: 'dummy_token_123',
    });
    expect(valid.success).toBe(true);

    const missingToken = workInquirySchema.safeParse({
      brandName: 'Puma India',
      contactName: 'Ananya Roy',
      contactEmail: 'ananya@puma.com',
      message: 'Short',
      turnstileToken: '',
    });
    expect(missingToken.success).toBe(false);
  });
});
