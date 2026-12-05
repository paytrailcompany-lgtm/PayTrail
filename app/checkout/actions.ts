'use server';

import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { z } from 'zod';
import { billingFormSchema, BillingFormValues } from '@/lib/validations/billing';
import { checkoutPlanSchema, checkoutBillingCycleSchema } from '@/lib/validations/common';
import {
  PRICING_PLANS,
  normalizePlanId,
  calculateSubscriptionPrice,
  NormalizedPlanId,
  BillingCycle,
} from '@/lib/plans';
import {
  createRazorpaySubscription,
  fetchRazorpayPayment,
  getRazorpayPublicKeyId,
  verifySubscriptionPaymentSignature,
} from '@/lib/razorpay';
import {
  rateLimitCheckoutDual,
  extractClientIpFromHeaders,
} from '@/lib/security/ratelimit';
import { logger } from '@/lib/logger';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { createSafeActionError } from '@/lib/security/safe-errors';

export interface CheckoutInitResult {
  success?: boolean;
  requiresAuth?: boolean;
  duplicateActive?: boolean;
  currentPlan?: string;
  subscriptionId?: string;
  razorpayKeyId?: string;
  totalPaise?: number;
  amountPaise?: number;
  gstPaise?: number;
  customerPrefill?: {
    name: string;
    email: string;
    contact: string;
  };
  error?: string;
  refId?: string;
  fieldErrors?: Record<string, string[]>;
}

/**
 * Validates billing details, prevents double subscriptions, creates Razorpay subscription,
 * and persists pending checkout record.
 */
export async function initiateCheckoutAction(
  rawPlan: string,
  rawBilling: string,
  formData: BillingFormValues
): Promise<CheckoutInitResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { requiresAuth: true, error: 'Authentication required. Please sign in to continue.' };
  }

  // Dual Rate Limiting on Checkout Actions (Per-User: 10/min, Per-IP: 20/min)
  const headerList = await headers();
  const clientIp = extractClientIpFromHeaders(headerList);
  const rl = await rateLimitCheckoutDual(user.id, clientIp);
  if (!rl.success) {
    return {
      error: 'Too many checkout attempts. Please wait a moment before trying again.',
    };
  }

  // 1. Server-side validation of plan & pricing (Never trust client prices)
  const planValidation = checkoutPlanSchema.safeParse(rawPlan);
  const billingValidation = checkoutBillingCycleSchema.safeParse(rawBilling);
  if (!planValidation.success || !billingValidation.success) {
    return { error: 'Invalid plan or billing cycle selected.' };
  }

  const planId = planValidation.data;
  const billing: BillingCycle = billingValidation.data;
  const pricing = calculateSubscriptionPrice(planId, billing);

  // 2. Validate billing form data with Zod
  const validation = billingFormSchema.safeParse(formData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please review and fix the highlighted billing details.',
    };
  }

  const bill = validation.data;

  // 3. Prevent duplicate active subscriptions
  const { data: activeSub } = await supabase
    .from('subscriptions')
    .select('id, plan, billing_cycle, status, current_period_end')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .maybeSingle();

  if (activeSub) {
    const isSamePlan = activeSub.plan === planId && activeSub.billing_cycle === billing;
    if (isSamePlan) {
      return {
        duplicateActive: true,
        currentPlan: PRICING_PLANS[activeSub.plan].name,
        error: `You already have an active ${PRICING_PLANS[activeSub.plan].name} plan. You can manage or cancel it from your Billing settings.`,
      };
    }
  }

  // 4. Save or update creator billing profile
  const { error: profileError } = await supabase.from('billing_profiles').upsert(
    {
      user_id: user.id,
      full_name: bill.fullName,
      email: bill.email,
      phone: bill.phone,
      business_name: bill.businessName || '',
      gstin: bill.gstin || null,
      address_line1: bill.addressLine1,
      address_line2: bill.addressLine2 || '',
      city: bill.city,
      state: bill.state,
      postal_code: bill.postalCode,
      country: bill.country || 'India',
      terms_accepted_at: new Date().toISOString(),
      terms_version: '2026.1',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (profileError) {
    logger.error('Failed to save billing profile', profileError);
    return { error: 'Failed to save billing profile. Please try again.' };
  }

  // 5. Create Razorpay Subscription via Server API
  try {
    const subscription = await createRazorpaySubscription({
      plan: planId,
      billingCycle: billing,
      userId: user.id,
      notes: {
        customer_email: bill.email,
        customer_name: bill.fullName,
        gstin: bill.gstin || 'None',
      },
    });

    const amountPaise = pricing.basePriceINR * 100;
    const gstPaise = pricing.gstAmountINR * 100;
    const totalPaise = pricing.totalAmountINR * 100;

    // 6. Record Pending Checkout Session
    const { error: pendingError } = await supabase.from('pending_checkout').insert({
      user_id: user.id,
      plan: planId,
      billing_cycle: billing,
      subscription_id: subscription.subscriptionId,
      amount_paise: amountPaise,
      gst_paise: gstPaise,
      total_paise: totalPaise,
      status: 'pending',
    });

    if (pendingError) {
      logger.error('Failed to record pending checkout session', pendingError);
      return { error: 'Could not initialize payment session. Please retry.' };
    }

    const keyId = getRazorpayPublicKeyId();

    return {
      success: true,
      subscriptionId: subscription.subscriptionId,
      razorpayKeyId: keyId,
      amountPaise,
      gstPaise,
      totalPaise,
      customerPrefill: {
        name: bill.fullName,
        email: bill.email,
        contact: bill.phone,
      },
    };
  } catch (err: unknown) {
    return createSafeActionError(
      'initiateCheckoutAction',
      err,
      'Payment provider is temporarily unavailable. Please retry in a few moments.'
    );
  }
}

/**
 * Verifies client payment callback signature and records payment reference.
 * Note: Real plan entitlement activation occurs authoritatively via webhook.
 */
const verifyCheckoutParamsSchema = z
  .object({
    subscriptionId: z.string().trim().min(5).max(120),
    paymentId: z.string().trim().min(5).max(120),
    signature: z.string().trim().min(16).max(256),
  })
  .strict();

export async function verifyCheckoutPaymentAction(params: {
  subscriptionId: string;
  paymentId: string;
  signature: string;
}): Promise<{ success: boolean; error?: string }> {
  await assertNotViewAsReadOnly();
  const parsed = verifyCheckoutParamsSchema.safeParse(params);
  if (!parsed.success) {
    return { success: false, error: 'Invalid checkout verification payload' };
  }
  const validParams = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'User session expired' };
  }

  const isValid = verifySubscriptionPaymentSignature(validParams);
  if (!isValid) {
    logger.warn('Tampered or invalid signature submitted to verifyCheckoutPaymentAction', {
      userId: user.id,
      subscriptionId: validParams.subscriptionId,
    });
    return { success: false, error: 'Signature verification failed' };
  }

  // Verify payment details directly with Razorpay API before recording
  let paymentStatus: 'authorized' | 'captured' = 'captured';
  let paymentAmountPaise: number | null = null;
  let paymentOrderId: string | null = null;
  try {
    const payment = await fetchRazorpayPayment(validParams.paymentId);
    if (payment.currency && String(payment.currency).toUpperCase() !== 'INR') {
      return { success: false, error: 'Unsupported payment currency' };
    }
    if (payment.status !== 'captured' && payment.status !== 'authorized') {
      return { success: false, error: `Payment not completed (status: ${payment.status})` };
    }
    paymentStatus = payment.status === 'authorized' ? 'authorized' : 'captured';
    paymentAmountPaise = Number(payment.amount) || null;
    paymentOrderId = payment.order_id || null;
  } catch (err) {
    logger.error('Failed to verify payment with Razorpay API', err, {
      userId: user.id,
      paymentId: validParams.paymentId,
    });
    return { success: false, error: 'Unable to verify payment status with Razorpay' };
  }

  // Update pending_checkout with payment reference for confirmation screen
  const serviceSupabase = createServiceClient();
  const { data: pendingRow } = await serviceSupabase
    .from('pending_checkout')
    .update({
      status: 'completed',
      razorpay_payment_id: validParams.paymentId,
      razorpay_order_id: paymentOrderId,
      updated_at: new Date().toISOString(),
    })
    .eq('subscription_id', validParams.subscriptionId)
    .eq('user_id', user.id)
    .select('plan, billing_cycle, total_paise')
    .maybeSingle();

  // Upsert subscription payment ledger record (idempotent on razorpay_payment_id)
  if (pendingRow) {
    await serviceSupabase.from('subscription_payments').upsert(
      {
        user_id: user.id,
        razorpay_payment_id: validParams.paymentId,
        razorpay_order_id: paymentOrderId,
        razorpay_subscription_id: validParams.subscriptionId,
        plan_id: pendingRow.plan,
        amount_paise: paymentAmountPaise ?? pendingRow.total_paise,
        currency: 'INR',
        payment_status: paymentStatus,
        billing_interval: pendingRow.billing_cycle,
        paid_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'razorpay_payment_id' }
    );
  }

  return { success: true };
}

/**
 * Fetches user's existing billing profile and creator profile for form pre-population
 */
export async function getExistingBillingProfileAction(): Promise<{
  billingProfile: Partial<BillingFormValues> | null;
  userEmail: string;
  userFullName: string;
  userBusinessName: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { billingProfile: null, userEmail: '', userFullName: '', userBusinessName: '' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name, gstin, address')
    .eq('id', user.id)
    .single();

  const { data: billing } = await supabase
    .from('billing_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (billing) {
    return {
      billingProfile: {
        fullName: billing.full_name,
        email: billing.email,
        phone: billing.phone,
        businessName: billing.business_name,
        gstin: billing.gstin || '',
        addressLine1: billing.address_line1,
        addressLine2: billing.address_line2,
        city: billing.city,
        state: billing.state as BillingFormValues['state'],
        postalCode: billing.postal_code,
        country: billing.country,
        acceptTerms: true,
      },
      userEmail: user.email || '',
      userFullName: profile?.full_name || '',
      userBusinessName: profile?.business_name || '',
    };
  }

  return {
    billingProfile: {
      fullName: profile?.full_name || '',
      email: user.email || '',
      phone: '',
      businessName: profile?.business_name || '',
      gstin: profile?.gstin || '',
      addressLine1: profile?.address || '',
      addressLine2: '',
      city: '',
      state: 'Maharashtra',
      postalCode: '',
      country: 'India',
      acceptTerms: true,
    },
    userEmail: user.email || '',
    userFullName: profile?.full_name || '',
    userBusinessName: profile?.business_name || '',
  };
}
