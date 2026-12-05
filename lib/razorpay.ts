import 'server-only';
import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { NormalizedPlanId, BillingCycle } from '@/lib/plans';
import { logger } from '@/lib/logger';

export interface CreateSubscriptionResult {
  subscriptionId: string;
  planId: string;
  status: string;
  shortUrl?: string;
}

export interface CreateOrderResult {
  orderId: string;
  amountPaise: number;
  currency: string;
  receipt: string;
  status: string;
}

const PLACEHOLDER_MARKERS = ['placeholder', 'your_', 'plan_your_'];

function isUnconfiguredValue(val: string | undefined): boolean {
  if (!val || !val.trim()) return true;
  const lower = val.trim().toLowerCase();
  return PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

/**
 * Returns the public Razorpay Key ID (safe for browser Checkout initialization).
 * Never returns RAZORPAY_KEY_SECRET.
 */
export function getRazorpayPublicKeyId(): string {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;
  if (isUnconfiguredValue(keyId) || !keyId!.startsWith('rzp_')) {
    throw new Error('Razorpay public key ID is not configured.');
  }
  return keyId!.trim();
}

/**
 * Initializes and returns an authenticated server-side Razorpay SDK instance.
 */
export function getRazorpayClient(): Razorpay {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (isUnconfiguredValue(keyId) || isUnconfiguredValue(keySecret)) {
    throw new Error('Razorpay server credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured.');
  }

  return new Razorpay({
    key_id: keyId!.trim(),
    key_secret: keySecret!.trim(),
  });
}

/**
 * Resolves the configured Razorpay Plan ID from environment variables.
 * Rejects missing or placeholder values so fake Plan IDs are never used.
 */
export function getRazorpayPlanId(plan: NormalizedPlanId, billing: BillingCycle): string {
  if (plan === 'free') {
    throw new Error('Free plan does not have a Razorpay Plan ID.');
  }
  const envKey = `RAZORPAY_PLAN_${plan.toUpperCase()}_${billing.toUpperCase()}`;
  const envVal = process.env[envKey];

  if (!isUnconfiguredValue(envVal) && envVal!.trim().startsWith('plan_')) {
    return envVal!.trim();
  }

  throw new Error(`Missing or unconfigured Razorpay Plan ID for ${envKey}.`);
}

/**
 * Creates a one-time Razorpay Order via the official SDK.
 */
export async function createRazorpayOrder(params: {
  amountPaise: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<CreateOrderResult> {
  if (!Number.isInteger(params.amountPaise) || params.amountPaise <= 0) {
    throw new Error('Order amount in paise must be a positive integer.');
  }

  const client = getRazorpayClient();
  const order = await client.orders.create({
    amount: params.amountPaise,
    currency: params.currency || 'INR',
    receipt: params.receipt.slice(0, 40),
    notes: params.notes || {},
  });

  logger.info('[Razorpay] Order created', {
    orderId: order.id,
    amountPaise: order.amount,
    currency: order.currency,
  });

  return {
    orderId: order.id,
    amountPaise: Number(order.amount),
    currency: order.currency,
    receipt: order.receipt || params.receipt,
    status: order.status,
  };
}

/**
 * Creates a recurring subscription in Razorpay via the official SDK.
 */
export async function createRazorpaySubscription(params: {
  plan: NormalizedPlanId;
  billingCycle: BillingCycle;
  userId: string;
  notes?: Record<string, string>;
}): Promise<CreateSubscriptionResult> {
  const razorpayPlanId = getRazorpayPlanId(params.plan, params.billingCycle);
  const client = getRazorpayClient();

  const subscription = await client.subscriptions.create({
    plan_id: razorpayPlanId,
    total_count: params.billingCycle === 'yearly' ? 10 : 120,
    quantity: 1,
    customer_notify: 1,
    notes: {
      user_id: params.userId,
      platform: 'paytrail',
      plan: params.plan,
      billing_cycle: params.billingCycle,
      ...(params.notes || {}),
    },
  });

  logger.info('[Razorpay] Subscription created', {
    subscriptionId: subscription.id,
    planId: subscription.plan_id,
    status: subscription.status,
  });

  return {
    subscriptionId: subscription.id,
    planId: subscription.plan_id,
    status: subscription.status,
    shortUrl: subscription.short_url,
  };
}

/**
 * Cancels an active Razorpay subscription via the official SDK.
 */
export async function cancelRazorpaySubscription(
  subscriptionId: string,
  cancelAtCycleEnd = true
): Promise<{ success: boolean; status: string }> {
  const client = getRazorpayClient();
  const cancelled = await client.subscriptions.cancel(subscriptionId, cancelAtCycleEnd);

  logger.info('[Razorpay] Subscription cancelled', {
    subscriptionId,
    cancelAtCycleEnd,
    status: cancelled.status,
  });

  return { success: true, status: cancelled.status };
}

/**
 * Fetches authoritative payment details directly from Razorpay API.
 */
export async function fetchRazorpayPayment(paymentId: string) {
  const client = getRazorpayClient();
  return client.payments.fetch(paymentId);
}

/**
 * Fetches authoritative subscription details directly from Razorpay API.
 */
export async function fetchRazorpaySubscription(subscriptionId: string) {
  const client = getRazorpayClient();
  return client.subscriptions.fetch(subscriptionId);
}

function timingSafeHexCompare(expectedHex: string, providedHex: string): boolean {
  if (!expectedHex || !providedHex) return false;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const providedBuf = Buffer.from(providedHex.trim(), 'hex');
  if (expectedBuf.length === 0 || expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Verifies Razorpay one-time order checkout callback signature:
 * HMAC-SHA256(razorpay_order_id + '|' + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
export function verifyOrderPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (isUnconfiguredValue(secret)) return false;

  try {
    const payload = `${params.orderId}|${params.paymentId}`;
    const expected = crypto
      .createHmac('sha256', secret!.trim())
      .update(payload)
      .digest('hex');

    return timingSafeHexCompare(expected, params.signature);
  } catch (err) {
    logger.error('Error verifying Razorpay order signature', err);
    return false;
  }
}

/**
 * Verifies Razorpay subscription checkout callback signature:
 * HMAC-SHA256(razorpay_payment_id + '|' + razorpay_subscription_id, RAZORPAY_KEY_SECRET)
 */
export function verifySubscriptionPaymentSignature(params: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (isUnconfiguredValue(secret)) return false;

  try {
    const payload = `${params.paymentId}|${params.subscriptionId}`;
    const expected = crypto
      .createHmac('sha256', secret!.trim())
      .update(payload)
      .digest('hex');

    return timingSafeHexCompare(expected, params.signature);
  } catch (err) {
    logger.error('Error verifying Razorpay subscription signature', err);
    return false;
  }
}
