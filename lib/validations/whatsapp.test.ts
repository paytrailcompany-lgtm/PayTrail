import { describe, it, expect } from 'vitest';
import {
  E164_PHONE_REGEX,
  phoneVerificationRequestSchema,
  phoneVerificationConfirmSchema,
  extractedDealDataSchema,
} from './whatsapp';

describe('WhatsApp Validations', () => {
  describe('E164_PHONE_REGEX & Request Schema', () => {
    it('accepts valid E.164 phone numbers with country code', () => {
      const validNumbers = [
        '+919876543210',
        '+14155552671',
        '+447911123456',
        '+971501234567',
      ];

      for (const phone of validNumbers) {
        expect(E164_PHONE_REGEX.test(phone)).toBe(true);
        const result = phoneVerificationRequestSchema.safeParse({ phone });
        expect(result.success).toBe(true);
      }
    });

    it('rejects invalid or local-only phone numbers', () => {
      const invalidNumbers = [
        '9876543210',
        '09876543210',
        '+01234567', // Cannot start with 0 after +
        'invalid-phone',
        '+123', // Too short (< 7 digits)
        '',
      ];

      for (const phone of invalidNumbers) {
        const result = phoneVerificationRequestSchema.safeParse({ phone });
        expect(result.success).toBe(false);
      }
    });
  });

  describe('phoneVerificationConfirmSchema', () => {
    it('accepts 6-digit verification code with consent', () => {
      const result = phoneVerificationConfirmSchema.safeParse({
        phone: '+919876543210',
        code: '123456',
        consent: true,
      });

      expect(result.success).toBe(true);
    });

    it('rejects codes that are not 6 digits or contain characters', () => {
      const invalidCodes = ['12345', '1234567', 'abcdef', '12345a', ''];

      for (const code of invalidCodes) {
        const result = phoneVerificationConfirmSchema.safeParse({
          phone: '+919876543210',
          code,
          consent: true,
        });
        expect(result.success).toBe(false);
      }
    });

    it('requires explicit consent to be true', () => {
      const result = phoneVerificationConfirmSchema.safeParse({
        phone: '+919876543210',
        code: '123456',
        consent: false,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('consent');
      }
    });
  });

  describe('extractedDealDataSchema', () => {
    it('validates a complete extracted deal payload', () => {
      const validPayload = {
        brandName: 'Nike India',
        amountRupees: 75000,
        deliverables: '1x Instagram Reel + 2x Stories',
        paymentTermsDays: 30,
        dueDate: '2026-12-15',
        confidence: 'high',
        notes: 'Requested product sent by brand',
      };

      const result = extractedDealDataSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
    });

    it('allows nullable extracted fields when voice audio is vague', () => {
      const partialPayload = {
        brandName: 'Puma',
        amountRupees: null,
        deliverables: null,
        paymentTermsDays: null,
        dueDate: null,
        confidence: 'low',
      };

      const result = extractedDealDataSchema.safeParse(partialPayload);
      expect(result.success).toBe(true);
    });

    it('rejects negative or zero amounts', () => {
      const negativeResult = extractedDealDataSchema.safeParse({
        brandName: 'Brand',
        amountRupees: -5000,
        deliverables: 'Post',
        paymentTermsDays: 30,
        dueDate: '2026-12-01',
      });
      expect(negativeResult.success).toBe(false);

      const zeroResult = extractedDealDataSchema.safeParse({
        brandName: 'Brand',
        amountRupees: 0,
        deliverables: 'Post',
        paymentTermsDays: 30,
        dueDate: '2026-12-01',
      });
      expect(zeroResult.success).toBe(false);
    });

    it('rejects invalid due date formats', () => {
      const result = extractedDealDataSchema.safeParse({
        brandName: 'Brand',
        amountRupees: 25000,
        deliverables: 'Video',
        paymentTermsDays: 15,
        dueDate: '15-12-2026', // Must be YYYY-MM-DD
      });
      expect(result.success).toBe(false);
    });
  });
});
