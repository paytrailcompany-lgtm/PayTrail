import { describe, it, expect } from 'vitest';
import { dealSchema, transformDealInputToDb } from './deal';

describe('Deal Validation & Transformation', () => {
  const validBrandId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
  const userId = 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22';

  it('validates a complete brand deal input', () => {
    const raw = {
      brandId: validBrandId,
      campaignName: 'Diwali Festive Mega Launch 2026',
      deliverables: '1 Dedicated YouTube Video (10-12 mins) + 2 Instagram Reels',
      amountRupees: '150000',
      paymentTermsDays: '30',
      dealDate: '2026-11-03',
      status: 'draft',
      notes: 'Agency is Schbang. Invoice after YouTube draft approval.',
    };

    const parsed = dealSchema.safeParse(raw);
    expect(parsed.success).toBe(true);

    if (parsed.success) {
      const dbPayload = transformDealInputToDb(parsed.data, userId);
      // Verify paise conversion: ₹1,50,000 = 15,000,000 paise
      expect(dbPayload.total_amount_paise).toBe(15000000);
      expect(dbPayload.currency).toBe('INR');
      expect(dbPayload.payment_terms_days).toBe(30);
      expect(dbPayload.user_id).toBe(userId);
    }
  });

  it('rejects negative or zero amounts', () => {
    const raw = {
      brandId: validBrandId,
      campaignName: 'Test Campaign',
      deliverables: '1 Instagram Story',
      amountRupees: 0,
      paymentTermsDays: 15,
    };

    const parsed = dealSchema.safeParse(raw);
    expect(parsed.success).toBe(false);
  });

  it('rejects short deliverables description', () => {
    const raw = {
      brandId: validBrandId,
      campaignName: 'Test Campaign',
      deliverables: '1 YT', // less than 5 characters
      amountRupees: 50000,
    };

    const parsed = dealSchema.safeParse(raw);
    expect(parsed.success).toBe(false);
  });

  it('handles optional notes properly', () => {
    const raw = {
      brandId: validBrandId,
      campaignName: 'Minimal Deal',
      deliverables: '1 Instagram Reel with link in bio',
      amountRupees: 75000,
      notes: '',
    };

    const parsed = dealSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const dbPayload = transformDealInputToDb(parsed.data, userId);
      expect(dbPayload.notes).toBeNull();
      expect(dbPayload.total_amount_paise).toBe(7500000);
    }
  });
});

