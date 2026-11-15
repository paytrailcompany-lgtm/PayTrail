import { describe, it, expect } from 'vitest';
import {
  uuidSchema,
  portalTokenSchema,
  creatorHandleSchema,
  guideSlugSchema,
  razorpaySubscriptionIdSchema,
  mfaCodeSchema,
  authCallbackQuerySchema,
  whatsappHandshakeQuerySchema,
  deleteAccountConfirmationSchema,
  checkoutPlanSchema,
  checkoutBillingCycleSchema,
} from './common';

describe('Common Server-Side Strict Validation Schemas', () => {
  describe('uuidSchema', () => {
    it('accepts valid UUID v4', () => {
      const valid = '123e4567-e89b-12d3-a456-426614174000';
      expect(uuidSchema.safeParse(valid).success).toBe(true);
    });

    it('rejects invalid or malformed UUIDs', () => {
      expect(uuidSchema.safeParse('not-a-uuid').success).toBe(false);
      expect(uuidSchema.safeParse('').success).toBe(false);
      expect(uuidSchema.safeParse('12345').success).toBe(false);
      expect(uuidSchema.safeParse('123e4567-e89b-12d3-a456-42661417400Z').success).toBe(false);
    });
  });

  describe('portalTokenSchema', () => {
    it('accepts exact 64-character lowercase hex token', () => {
      const token = 'a'.repeat(64);
      expect(portalTokenSchema.safeParse(token).success).toBe(true);
    });

    it('rejects tokens with invalid length or non-hex characters', () => {
      expect(portalTokenSchema.safeParse('a'.repeat(63)).success).toBe(false);
      expect(portalTokenSchema.safeParse('a'.repeat(65)).success).toBe(false);
      expect(portalTokenSchema.safeParse('g'.repeat(64)).success).toBe(false);
      expect(portalTokenSchema.safeParse('A'.repeat(64)).success).toBe(false);
    });
  });

  describe('creatorHandleSchema', () => {
    it('accepts valid creator handles', () => {
      expect(creatorHandleSchema.safeParse('tech_guru').success).toBe(true);
      expect(creatorHandleSchema.safeParse('sarah-designs').success).toBe(true);
      expect(creatorHandleSchema.safeParse('creator123').success).toBe(true);
    });

    it('rejects invalid handles, reserved words, or improper characters', () => {
      expect(creatorHandleSchema.safeParse('ab').success).toBe(false); // too short
      expect(creatorHandleSchema.safeParse('a'.repeat(31)).success).toBe(false); // too long
      expect(creatorHandleSchema.safeParse('-badstart').success).toBe(false);
      expect(creatorHandleSchema.safeParse('badend-').success).toBe(false);
      expect(creatorHandleSchema.safeParse('creator@deal').success).toBe(false);
    });
  });

  describe('guideSlugSchema', () => {
    it('accepts valid lowercase kebab-case slug', () => {
      expect(guideSlugSchema.safeParse('viral-reels-playbook').success).toBe(true);
      expect(guideSlugSchema.safeParse('brand-outreach-101').success).toBe(true);
    });

    it('rejects invalid characters, uppercase, or empty strings', () => {
      expect(guideSlugSchema.safeParse('Viral_Reels').success).toBe(false);
      expect(guideSlugSchema.safeParse('').success).toBe(false);
      expect(guideSlugSchema.safeParse('a').success).toBe(false);
    });
  });

  describe('razorpaySubscriptionIdSchema', () => {
    it('accepts valid Razorpay subscription ID', () => {
      expect(razorpaySubscriptionIdSchema.safeParse('sub_1234567890abcdef').success).toBe(true);
    });

    it('rejects invalid prefixes or lengths', () => {
      expect(razorpaySubscriptionIdSchema.safeParse('pay_1234567890abcdef').success).toBe(false);
      expect(razorpaySubscriptionIdSchema.safeParse('sub_12').success).toBe(false);
      expect(razorpaySubscriptionIdSchema.safeParse('').success).toBe(false);
    });
  });

  describe('mfaCodeSchema', () => {
    it('accepts valid 6-digit MFA codes', () => {
      expect(mfaCodeSchema.safeParse('123456').success).toBe(true);
      expect(mfaCodeSchema.safeParse('000000').success).toBe(true);
    });

    it('rejects non-digit or wrong-length codes', () => {
      expect(mfaCodeSchema.safeParse('12345').success).toBe(false);
      expect(mfaCodeSchema.safeParse('1234567').success).toBe(false);
      expect(mfaCodeSchema.safeParse('12345a').success).toBe(false);
      expect(mfaCodeSchema.safeParse('').success).toBe(false);
    });
  });

  describe('authCallbackQuerySchema (Strict)', () => {
    it('accepts valid query parameters for OAuth code exchange', () => {
      const res = authCallbackQuerySchema.safeParse({
        code: 'valid-auth-code',
        state: 'csrf-state-token',
        next: '/dashboard/invoices',
      });
      expect(res.success).toBe(true);
    });

    it('accepts valid query parameters for OAuth error response', () => {
      const res = authCallbackQuerySchema.safeParse({
        error: 'access_denied',
        error_code: '403',
        error_description: 'User cancelled OAuth flow',
      });
      expect(res.success).toBe(true);
    });

    it('accepts valid query parameters for Supabase email OTP verification', () => {
      const res = authCallbackQuerySchema.safeParse({
        token_hash: 'pkce-token-hash-12345',
        type: 'signup',
        next: '/dashboard',
      });
      expect(res.success).toBe(true);
    });

    it('rejects unexpected extra query fields (.strict())', () => {
      const res = authCallbackQuerySchema.safeParse({
        code: 'valid-auth-code',
        unexpectedField: 'malicious-data',
      });
      expect(res.success).toBe(false);
    });
  });

  describe('whatsappHandshakeQuerySchema (Strict)', () => {
    it('accepts valid webhook handshake parameters', () => {
      const res = whatsappHandshakeQuerySchema.safeParse({
        'hub.mode': 'subscribe',
        'hub.verify_token': 'my-verify-token',
        'hub.challenge': '1158201444',
      });
      expect(res.success).toBe(true);
    });

    it('rejects missing or extra fields', () => {
      const missing = whatsappHandshakeQuerySchema.safeParse({
        'hub.mode': 'subscribe',
      });
      expect(missing.success).toBe(false);

      const extra = whatsappHandshakeQuerySchema.safeParse({
        'hub.mode': 'subscribe',
        'hub.verify_token': 'token',
        'hub.challenge': '123',
        extra: 'field',
      });
      expect(extra.success).toBe(false);
    });
  });

  describe('deleteAccountConfirmationSchema (Strict)', () => {
    it('accepts exact confirmation phrase', () => {
      const res = deleteAccountConfirmationSchema.safeParse({
        confirmationText: 'DELETE MY ACCOUNT',
      });
      expect(res.success).toBe(true);
    });

    it('rejects mismatched confirmation phrase or extra fields', () => {
      expect(
        deleteAccountConfirmationSchema.safeParse({ confirmationText: 'delete my account' }).success
      ).toBe(false);
      expect(
        deleteAccountConfirmationSchema.safeParse({
          confirmationText: 'DELETE MY ACCOUNT',
          extra: 'field',
        }).success
      ).toBe(false);
    });
  });

  describe('checkoutPlanSchema and checkoutBillingCycleSchema', () => {
    it('accepts valid checkout plans and billing cycles', () => {
      expect(checkoutPlanSchema.safeParse('basic').success).toBe(true);
      expect(checkoutPlanSchema.safeParse('pro').success).toBe(true);

      expect(checkoutBillingCycleSchema.safeParse('monthly').success).toBe(true);
      expect(checkoutBillingCycleSchema.safeParse('yearly').success).toBe(true);
    });

    it('rejects invalid plans and billing cycles', () => {
      expect(checkoutPlanSchema.safeParse('free').success).toBe(false);
      expect(checkoutPlanSchema.safeParse('starter').success).toBe(false);
      expect(checkoutPlanSchema.safeParse('agency').success).toBe(false);
      expect(checkoutPlanSchema.safeParse('enterprise').success).toBe(false);
      expect(checkoutBillingCycleSchema.safeParse('quarterly').success).toBe(false);
    });
  });
});
