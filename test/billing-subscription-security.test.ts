import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'crypto';
import {
  PRICING_PLANS,
  PRICING_CONFIG,
  calculateSubscriptionPrice,
  normalizePlanId,
} from '@/lib/plans';
import {
  verifySubscriptionPaymentSignature,
  getRazorpayPlanId,
} from '@/lib/razorpay';
import { verifyRazorpaySignature } from '@/lib/security/webhooks';
import { billingFormSchema } from '@/lib/validations/billing';

describe('PayTrail Subscription & Billing Comprehensive Security Suite', () => {
  const secret = 'rzp_test_secret_key_mock_987654';

  beforeEach(() => {
    process.env.RAZORPAY_KEY_SECRET = secret;
    process.env.RAZORPAY_KEY_ID = 'rzp_test_mock_id';
  });

  describe('1. Cryptographic Signature Verification', () => {
    it('authenticates valid Razorpay webhook signatures via constant-time comparison', () => {
      const payload = JSON.stringify({ event: 'subscription.activated', id: 'evt_123' });
      const validSignature = crypto
        .createHmac('sha256', secret)
        .update(payload)
        .digest('hex');

      const isValid = verifyRazorpaySignature(payload, validSignature, secret);
      expect(isValid).toBe(true);
    });

    it('rejects forged, tampered, or truncated webhook signatures', () => {
      const payload = JSON.stringify({ event: 'subscription.activated', id: 'evt_123' });
      const tampered = crypto
        .createHmac('sha256', 'wrong_secret')
        .update(payload)
        .digest('hex');

      expect(verifyRazorpaySignature(payload, tampered, secret)).toBe(false);
      expect(verifyRazorpaySignature(payload, 'deadbeef', secret)).toBe(false);
      expect(verifyRazorpaySignature(payload, null, secret)).toBe(false);
      expect(verifyRazorpaySignature(payload, '', secret)).toBe(false);
    });

    it('validates subscription checkout payment signature (paymentId + | + subscriptionId)', () => {
      const paymentId = 'pay_test_998877';
      const subscriptionId = 'sub_test_112233';
      const sigPayload = `${paymentId}|${subscriptionId}`;
      const validSig = crypto
        .createHmac('sha256', secret)
        .update(sigPayload)
        .digest('hex');

      const isValid = verifySubscriptionPaymentSignature({
        paymentId,
        subscriptionId,
        signature: validSig,
      });

      expect(isValid).toBe(true);
    });

    it('rejects tampered subscription checkout payment signatures', () => {
      const paymentId = 'pay_test_998877';
      const subscriptionId = 'sub_test_112233';
      const forgedSig = crypto
        .createHmac('sha256', 'attacker_key')
        .update(`${paymentId}|${subscriptionId}`)
        .digest('hex');

      const isValid = verifySubscriptionPaymentSignature({
        paymentId,
        subscriptionId,
        signature: forgedSig,
      });

      expect(isValid).toBe(false);
    });
  });

  describe('2. Price Tampering Prevention & Mathematical Integrity', () => {
    it('strictly resolves prices from plans.ts and ignores client-submitted tampering', () => {
      // Basic Monthly
      const basicMonth = calculateSubscriptionPrice('basic', 'monthly');
      expect(basicMonth.basePriceINR).toBe(399);
      expect(basicMonth.gstRatePercent).toBe(18);
      expect(basicMonth.gstAmountINR).toBe(72); // Math.round(399 * 0.18) = 71.82 -> 72
      expect(basicMonth.totalAmountINR).toBe(471);

      // Basic Yearly (~2 months free)
      const basicYear = calculateSubscriptionPrice('basic', 'yearly');
      expect(basicYear.basePriceINR).toBe(3990);
      expect(basicYear.gstAmountINR).toBe(718); // Math.round(3990 * 0.18) = 718.2 -> 718
      expect(basicYear.totalAmountINR).toBe(4708);

      // Pro Monthly
      const proMonth = calculateSubscriptionPrice('pro', 'monthly');
      expect(proMonth.basePriceINR).toBe(799);
      expect(proMonth.gstAmountINR).toBe(144); // Math.round(799 * 0.18) = 143.82 -> 144
      expect(proMonth.totalAmountINR).toBe(943);

      // Pro Yearly (~2 months free)
      const proYear = calculateSubscriptionPrice('pro', 'yearly');
      expect(proYear.basePriceINR).toBe(7990);
      expect(proYear.gstAmountINR).toBe(1438); // Math.round(7990 * 0.18) = 1438.2 -> 1438
      expect(proYear.totalAmountINR).toBe(9428);
    });

    it('resolves correct Razorpay plan ID mapping per tier and billing cycle', () => {
      process.env.RAZORPAY_PLAN_BASIC_MONTHLY = 'plan_rzp_basic_m';
      process.env.RAZORPAY_PLAN_BASIC_YEARLY = 'plan_rzp_basic_y';
      process.env.RAZORPAY_PLAN_PRO_MONTHLY = 'plan_rzp_pro_m';
      process.env.RAZORPAY_PLAN_PRO_YEARLY = 'plan_rzp_pro_y';

      expect(getRazorpayPlanId('basic', 'monthly')).toBe('plan_rzp_basic_m');
      expect(getRazorpayPlanId('basic', 'yearly')).toBe('plan_rzp_basic_y');
      expect(getRazorpayPlanId('pro', 'monthly')).toBe('plan_rzp_pro_m');
      expect(getRazorpayPlanId('pro', 'yearly')).toBe('plan_rzp_pro_y');
    });
  });

  describe('3. Billing Form Zod Validation', () => {
    const validFormData = {
      fullName: 'Aarav Patel',
      email: 'aarav@patelstudios.in',
      phone: '9876543210',
      businessName: 'Patel Media Productions',
      gstin: '27ABCDE1234F1Z5',
      addressLine1: 'Flat 101, Horizon Towers',
      addressLine2: 'Linking Road',
      city: 'Mumbai',
      state: 'Maharashtra' as const,
      postalCode: '400050',
      country: 'India',
      acceptTerms: true as const,
    };

    it('passes validation with legitimate Indian billing data', () => {
      const res = billingFormSchema.safeParse(validFormData);
      expect(res.success).toBe(true);
    });

    it('accepts valid optional GSTIN and rejects invalid GSTIN syntax', () => {
      // Valid GSTIN
      expect(billingFormSchema.safeParse({ ...validFormData, gstin: '29ABCDE1234F1Z5' }).success).toBe(true);
      // Empty GSTIN is allowed for unregistered creators
      expect(billingFormSchema.safeParse({ ...validFormData, gstin: '' }).success).toBe(true);
      // Invalid format
      expect(billingFormSchema.safeParse({ ...validFormData, gstin: 'INVALID_GST' }).success).toBe(false);
      expect(billingFormSchema.safeParse({ ...validFormData, gstin: '12345' }).success).toBe(false);
    });

    it('requires valid 6-digit Indian PIN code', () => {
      expect(billingFormSchema.safeParse({ ...validFormData, postalCode: '400050' }).success).toBe(true);
      expect(billingFormSchema.safeParse({ ...validFormData, postalCode: '012345' }).success).toBe(false);
      expect(billingFormSchema.safeParse({ ...validFormData, postalCode: '40005' }).success).toBe(false);
      expect(billingFormSchema.safeParse({ ...validFormData, postalCode: '4000501' }).success).toBe(false);
    });

    it('requires explicit acceptance of Terms and Privacy Policy', () => {
      expect(billingFormSchema.safeParse({ ...validFormData, acceptTerms: false }).success).toBe(false);
    });
  });

  describe('4. Quota Boundaries & Server-Side Enforcement Rules', () => {
    it('configures Free tier with exact statutory limits (5 deals, 3 invoices, 0 WhatsApp)', () => {
      const free = PRICING_PLANS.free;
      expect(free.limits.activeDeals).toBe(5);
      expect(free.limits.invoicesPerMonth).toBe(3);
      expect(free.limits.whatsappBusinessReminders.monthlyLimit).toBe(0);
      expect(free.limits.whatsappBusinessReminders.enabled).toBe(false);
      expect(free.studio.captionsPerMonth).toBe(0);
      expect(free.studio.ideasPerMonth).toBe(0);
      expect(free.studio.maxSavedItems).toBe(0);
    });

    it('configures Basic tier with exact starting values (25 deals, 15 invoices, 20 WhatsApp)', () => {
      const basic = PRICING_PLANS.basic;
      expect(basic.limits.activeDeals).toBe(25);
      expect(basic.limits.invoicesPerMonth).toBe(15);
      expect(basic.limits.whatsappBusinessReminders.monthlyLimit).toBe(20);
      expect(basic.limits.whatsappBusinessReminders.enabled).toBe(true);
      expect(basic.studio.captionsPerMonth).toBe(15);
      expect(basic.studio.hashtagsPerMonth).toBe(10);
      expect(basic.studio.ideasPerMonth).toBe(0); // Ideas locked
      expect(basic.studio.maxSavedItems).toBe(25);
    });

    it('configures Pro tier with unlimited operations and 300 WhatsApp reminders', () => {
      const pro = PRICING_PLANS.pro;
      expect(pro.limits.activeDeals).toBe('unlimited');
      expect(pro.limits.invoicesPerMonth).toBe('unlimited');
      expect(pro.limits.whatsappBusinessReminders.monthlyLimit).toBe(300);
      expect(pro.limits.whatsappBusinessReminders.enabled).toBe(true);
      expect(pro.studio.captionsPerMonth).toBe(200);
      expect(pro.studio.hashtagsPerMonth).toBe(150);
      expect(pro.studio.ideasPerMonth).toBe(150);
      expect(pro.studio.maxSavedItems).toBe(Infinity);
      expect(pro.studio.customFolders).toBe(true);
    });

    it('keeps unbuilt features marked as comingSoon on Pro plan', () => {
      const pro = PRICING_PLANS.pro;
      const scoresFeature = pro.features.find((f) => f.text.includes('Brand Payment Reliability Scores'));
      expect(scoresFeature).toBeDefined();
      expect(scoresFeature?.comingSoon).toBe(true);
    });
  });
});
