import 'server-only';
import crypto from 'crypto';
import { NormalizedPlanId, BillingCycle } from '@/lib/plans';
import { logger } from '@/lib/logger';

export interface CreateSubscriptionResult {
  subscriptionId: string;
  planId: string;
  status: string;
  isMock?: boolean;
}

/**
 * Resolves the configured Razorpay Plan ID from environment variables.
 */
export function getRazorpayPlanId(plan: NormalizedPlanId, billing: BillingCycle): string {
  const envKey = `RAZORPAY_PLAN_${plan.toUpperCase()}_${billing.toUpperCase()}`;
  const envVal = process.env[envKey];

  if (envVal && !envVal.includes('placeholder')) {
    return envVal;
  }

  // Graceful fallback for local test harness / staging
  return `plan_test_${plan}_${billing}`;
}

function getRazorpayAuthHeader(): string {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  return 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
}

function isMockMode(): boolean {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return (
    !keyId ||
    !keySecret ||
    keyId.includes('placeholder') ||
    keySecret.includes('placeholder') ||
    keyId.includes('mock')
  );
}

/**
 * Creates a recurring subscription in Razorpay (or mock in development).
 */
export async function createRazorpaySubscription(params: {
  plan: NormalizedPlanId;
  billingCycle: BillingCycle;
  userId: string;
  notes?: Record<string, string>;
}): Promise<CreateSubscriptionResult> {
  const razorpayPlanId = getRazorpayPlanId(params.plan, params.billingCycle);

  // In local test mode without live keys, simulate subscription creation
  if (isMockMode()) {
    const mockSubId = `sub_test_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    logger.info('[Razorpay] Mock subscription created', {
      mockSubId,
      plan: params.plan,
      billingCycle: params.billingCycle,
    });
    return {
      subscriptionId: mockSubId,
      planId: razorpayPlanId,
      status: 'created',
      isMock: true,
    };
  }

  const payload = {
    plan_id: razorpayPlanId,
    total_count: params.billingCycle === 'yearly' ? 10 : 120, // 10 years or 10 years monthly
    quantity: 1,
    customer_notify: 1,
    notes: {
      user_id: params.userId,
      platform: 'paytrail',
      plan: params.plan,
      billing_cycle: params.billingCycle,
      ...(params.notes || {}),
    },
  };

  const res = await fetch('https://api.razorpay.com/v1/subscriptions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: getRazorpayAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    logger.error('[Razorpay] Failed to create subscription', { status: res.status, errorBody });
    throw new Error(`Razorpay subscription creation failed (${res.status}): ${errorBody}`);
  }

  const data = await res.json();
  return {
    subscriptionId: data.id,
    planId: data.plan_id,
    status: data.status,
  };
}

/**
 * Cancels an active Razorpay subscription.
 */
export async function cancelRazorpaySubscription(
  subscriptionId: string,
  cancelAtCycleEnd = true
): Promise<{ success: boolean; status: string }> {
  if (isMockMode()) {
    logger.info('[Razorpay] Mock subscription cancelled', { subscriptionId, cancelAtCycleEnd });
    return { success: true, status: 'cancelled' };
  }

  const res = await fetch(`https://api.razorpay.com/v1/subscriptions/${subscriptionId}/cancel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: getRazorpayAuthHeader(),
    },
    body: JSON.stringify({
      cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0,
    }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    logger.error('[Razorpay] Failed to cancel subscription', { subscriptionId, errorBody });
    throw new Error(`Razorpay cancellation failed: ${errorBody}`);
  }

  const data = await res.json();
  return { success: true, status: data.status };
}

/**
 * Verifies Razorpay subscription checkout callback signature:
 * HMAC-SHA256(razorpay_payment_id + '|' + razorpay_subscription_id, secret)
 */
export function verifySubscriptionPaymentSignature(params: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;

  // In test/mock mode with test identifiers
  if (isMockMode() && params.signature.startsWith('mock_sig_')) {
    return true;
  }

  try {
    const payload = `${params.paymentId}|${params.subscriptionId}`;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    const expectedBuf = Buffer.from(expected, 'hex');
    const providedBuf = Buffer.from(params.signature, 'hex');

    if (expectedBuf.length !== providedBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuf, providedBuf);
  } catch (err) {
    logger.error('Error verifying Razorpay subscription signature', err);
    return false;
  }
}
