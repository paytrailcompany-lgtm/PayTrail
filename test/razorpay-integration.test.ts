import { describe, it, expect, vi, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';

const {
  mockOrdersCreate,
  mockSubsCreate,
  mockSubsCancel,
  mockPaymentsFetch,
  mockSubsFetch,
  mockRecordProcessedWebhook,
} = vi.hoisted(() => ({
  mockOrdersCreate: vi.fn(),
  mockSubsCreate: vi.fn(),
  mockSubsCancel: vi.fn(),
  mockPaymentsFetch: vi.fn(),
  mockSubsFetch: vi.fn(),
  mockRecordProcessedWebhook: vi.fn(),
}));

vi.mock('razorpay', () => {
  return {
    default: class MockRazorpay {
      orders = { create: mockOrdersCreate };
      subscriptions = {
        create: mockSubsCreate,
        cancel: mockSubsCancel,
        fetch: mockSubsFetch,
      };
      payments = { fetch: mockPaymentsFetch };
    },
  };
});

vi.mock('@/lib/security/webhooks', async () => {
  const actual = await vi.importActual<typeof import('@/lib/security/webhooks')>(
    '@/lib/security/webhooks'
  );
  return {
    ...actual,
    recordProcessedWebhook: mockRecordProcessedWebhook,
  };
});

vi.mock('@/lib/security/ratelimit', () => ({
  rateLimitWebhook: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/lib/security/alerts', () => ({
  sendSecurityAlert: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/billing-emails', () => ({
  sendCustomerWelcomeEmail: vi.fn().mockResolvedValue(undefined),
  sendOwnerSubscriberAlert: vi.fn().mockResolvedValue(undefined),
  sendPaymentFailedEmail: vi.fn().mockResolvedValue(undefined),
  sendSubscriptionCancelledEmail: vi.fn().mockResolvedValue(undefined),
}));

const mockUpsert = vi.fn().mockResolvedValue({ error: null });
const mockUpdateEq = vi.fn().mockResolvedValue({ error: null });
const mockUpdate = vi.fn(() => ({
  eq: vi.fn(() => ({
    neq: vi.fn().mockResolvedValue({ error: null }),
  })),
  then: (resolve: (v: unknown) => void) => resolve({ error: null }),
}));

function makeSupabaseMock(overrides: Record<string, unknown> = {}) {
  return {
    from: vi.fn((table: string) => {
      if (table === 'pending_checkout') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: overrides.pending ?? {
                  user_id: 'user_123',
                  plan: 'basic',
                  billing_cycle: 'monthly',
                  total_paise: 47100,
                },
              }),
            })),
          })),
          update: vi.fn(() => ({ eq: mockUpdateEq })),
        };
      }
      if (table === 'subscriptions') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: overrides.existingSub ?? {
                  user_id: 'user_123',
                  plan: 'basic',
                  billing_cycle: 'monthly',
                  status: 'active',
                },
              }),
            })),
          })),
          upsert: mockUpsert,
          update: vi.fn(() => ({ eq: mockUpdateEq })),
        };
      }
      if (table === 'billing_profiles') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  email: 'creator@example.com',
                  full_name: 'Test Creator',
                  phone: '9999999999',
                },
              }),
            })),
          })),
        };
      }
      if (table === 'profiles' || table === 'subscription_payments') {
        return {
          upsert: mockUpsert,
          update: vi.fn(() => ({ eq: mockUpdateEq })),
        };
      }
      return {
        upsert: mockUpsert,
        update: mockUpdate,
      };
    }),
  };
}

let currentSupabase = makeSupabaseMock();
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => currentSupabase,
}));

import {
  createRazorpayOrder,
  createRazorpaySubscription,
  cancelRazorpaySubscription,
  fetchRazorpayPayment,
  getRazorpayPlanId,
  getRazorpayPublicKeyId,
  verifyOrderPaymentSignature,
  verifySubscriptionPaymentSignature,
} from '@/lib/razorpay';
import { POST as paymentsWebhookPost } from '@/app/api/payments/webhook/route';

describe('Razorpay Integration & Webhook Lifecycle Suite', () => {
  const keyId = 'rzp_test_unit_key_id';
  const keySecret = 'rzp_test_unit_secret_123456';
  const webhookSecret = 'whsec_test_unit_secret_654321';

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RAZORPAY_KEY_ID = keyId;
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = keyId;
    process.env.RAZORPAY_KEY_SECRET = keySecret;
    process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;
    process.env.RAZORPAY_PLAN_BASIC_MONTHLY = 'plan_test_basic_m';
    process.env.RAZORPAY_PLAN_BASIC_YEARLY = 'plan_test_basic_y';
    process.env.RAZORPAY_PLAN_PRO_MONTHLY = 'plan_test_pro_m';
    process.env.RAZORPAY_PLAN_PRO_YEARLY = 'plan_test_pro_y';
    currentSupabase = makeSupabaseMock();
    mockRecordProcessedWebhook.mockResolvedValue({ isDuplicate: false });
  });

  describe('SDK Initialization & Credential Guards', () => {
    it('returns public key ID and never exposes secret key', () => {
      expect(getRazorpayPublicKeyId()).toBe(keyId);
      expect(getRazorpayPublicKeyId()).not.toContain(keySecret);
    });

    it('rejects placeholder or missing Razorpay plan IDs', () => {
      process.env.RAZORPAY_PLAN_BASIC_MONTHLY = 'plan_your_basic_monthly_id';
      expect(() => getRazorpayPlanId('basic', 'monthly')).toThrow();
    });

    it('creates one-time Razorpay order and verifies order payment signature', async () => {
      mockOrdersCreate.mockResolvedValue({
        id: 'order_test_001',
        amount: 47100,
        currency: 'INR',
        receipt: 'rcpt_001',
        status: 'created',
      });

      const order = await createRazorpayOrder({
        amountPaise: 47100,
        receipt: 'rcpt_001',
        notes: { user_id: 'user_123' },
      });

      expect(order.orderId).toBe('order_test_001');
      expect(order.amountPaise).toBe(47100);

      const sig = crypto
        .createHmac('sha256', keySecret)
        .update('order_test_001|pay_test_001')
        .digest('hex');

      expect(
        verifyOrderPaymentSignature({
          orderId: 'order_test_001',
          paymentId: 'pay_test_001',
          signature: sig,
        })
      ).toBe(true);

      expect(
        verifyOrderPaymentSignature({
          orderId: 'order_test_001',
          paymentId: 'pay_test_001',
          signature: 'deadbeef'.repeat(8),
        })
      ).toBe(false);
    });

    it('creates and cancels recurring subscription via official SDK', async () => {
      mockSubsCreate.mockResolvedValue({
        id: 'sub_test_001',
        plan_id: 'plan_test_basic_m',
        status: 'created',
        short_url: 'https://rzp.io/i/sub_test_001',
      });
      mockSubsCancel.mockResolvedValue({ status: 'cancelled' });
      mockPaymentsFetch.mockResolvedValue({ id: 'pay_001', status: 'captured', currency: 'INR' });

      const sub = await createRazorpaySubscription({
        plan: 'basic',
        billingCycle: 'monthly',
        userId: 'user_123',
      });
      expect(sub.subscriptionId).toBe('sub_test_001');

      const cancel = await cancelRazorpaySubscription('sub_test_001', true);
      expect(cancel).toEqual({ success: true, status: 'cancelled' });

      const payment = await fetchRazorpayPayment('pay_001');
      expect(payment.status).toBe('captured');
    });

    it('rejects mock_sig_ bypass in verifySubscriptionPaymentSignature', () => {
      expect(
        verifySubscriptionPaymentSignature({
          paymentId: 'pay_123',
          subscriptionId: 'sub_123',
          signature: 'mock_sig_bypass_attempt',
        })
      ).toBe(false);
    });
  });

  describe('POST /api/payments/webhook', () => {
    function makeSignedRequest(bodyObj: unknown, overrideSig?: string) {
      const raw = JSON.stringify(bodyObj);
      const sig =
        overrideSig ??
        crypto.createHmac('sha256', webhookSecret).update(raw).digest('hex');
      return new NextRequest('https://www.paytrail.online/api/payments/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': sig,
          'x-razorpay-event-id': 'evt_test_001',
        },
        body: raw,
      });
    }

    it('returns 401 on invalid webhook signature', async () => {
      const req = makeSignedRequest({ event: 'subscription.activated' }, 'invalid_sig');
      const res = await paymentsWebhookPost(req);
      expect(res.status).toBe(401);
    });

    it('ignores duplicate webhook deliveries idempotently', async () => {
      mockRecordProcessedWebhook.mockResolvedValue({ isDuplicate: true });
      const req = makeSignedRequest({ event: 'subscription.activated' });
      const res = await paymentsWebhookPost(req);
      const json = await res.json();
      expect(res.status).toBe(200);
      expect(json.status).toBe('duplicate_ignored');
    });

    it('activates subscription and records captured payment on subscription.activated', async () => {
      const req = makeSignedRequest({
        event: 'subscription.activated',
        payload: {
          subscription: {
            entity: {
              id: 'sub_test_001',
              plan_id: 'plan_test_basic_m',
              customer_id: 'cust_001',
              current_start: 1796400000,
              current_end: 1799000000,
              notes: { user_id: 'user_123', plan: 'basic', billing_cycle: 'monthly' },
            },
          },
          payment: {
            entity: {
              id: 'pay_test_001',
              order_id: 'order_test_001',
              amount: 47100,
              currency: 'INR',
              status: 'captured',
              email: 'creator@example.com',
            },
          },
        },
      });

      const res = await paymentsWebhookPost(req);
      expect(res.status).toBe(200);
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user_123',
          razorpay_subscription_id: 'sub_test_001',
          status: 'active',
        }),
        { onConflict: 'user_id' }
      );
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user_123',
          razorpay_payment_id: 'pay_test_001',
          payment_status: 'captured',
          amount_paise: 47100,
        }),
        { onConflict: 'razorpay_payment_id' }
      );
    });

    it('records failed payment in payments ledger on payment.failed', async () => {
      const req = makeSignedRequest({
        event: 'payment.failed',
        payload: {
          payment: {
            entity: {
              id: 'pay_fail_001',
              subscription_id: 'sub_test_001',
              amount: 47100,
              currency: 'INR',
              error_description: 'Insufficient funds',
            },
          },
        },
      });

      const res = await paymentsWebhookPost(req);
      expect(res.status).toBe(200);
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user_123',
          razorpay_payment_id: 'pay_fail_001',
          payment_status: 'failed',
          error_description: 'Insufficient funds',
        }),
        { onConflict: 'razorpay_payment_id' }
      );
    });

    it('handles subscription.paused, subscription.resumed, and refund.processed', async () => {
      const pauseReq = makeSignedRequest({
        event: 'subscription.paused',
        payload: {
          subscription: { entity: { id: 'sub_test_001', notes: { user_id: 'user_123' } } },
        },
      });
      expect((await paymentsWebhookPost(pauseReq)).status).toBe(200);

      const resumeReq = makeSignedRequest({
        event: 'subscription.resumed',
        payload: {
          subscription: { entity: { id: 'sub_test_001', notes: { user_id: 'user_123' } } },
        },
      });
      expect((await paymentsWebhookPost(resumeReq)).status).toBe(200);

      const refundReq = makeSignedRequest({
        event: 'refund.processed',
        payload: {
          refund: { entity: { id: 'rfnd_001', payment_id: 'pay_test_001', amount: 47100 } },
        },
      });
      expect((await paymentsWebhookPost(refundReq)).status).toBe(200);
      expect(mockUpdateEq).toHaveBeenCalled();
    });
  });
});
