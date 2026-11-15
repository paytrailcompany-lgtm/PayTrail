'use server';

import { createClient } from '@/lib/supabase/server';
import { normalizePlanId } from '@/lib/plans';
import { razorpaySubscriptionIdSchema } from '@/lib/validations/common';

export interface SubscriptionStatusCheckResult {
  isConfirmed: boolean;
  status: string;
  plan?: string;
  currentPeriodEnd?: string;
}

/**
 * Polled safely by checkout success page to verify authoritative activation via webhook
 */
export async function checkSubscriptionActivationAction(
  subscriptionId: string
): Promise<SubscriptionStatusCheckResult> {
  const idValidation = razorpaySubscriptionIdSchema.safeParse(subscriptionId);
  if (!idValidation.success) {
    return { isConfirmed: false, status: 'invalid_subscription_id' };
  }
  const cleanSubscriptionId = idValidation.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { isConfirmed: false, status: 'unauthenticated' };
  }

  // Check subscriptions table
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('status, plan, current_period_end')
    .eq('user_id', user.id)
    .eq('razorpay_subscription_id', cleanSubscriptionId)
    .maybeSingle();

  if (sub && sub.status === 'active') {
    return {
      isConfirmed: true,
      status: sub.status,
      plan: sub.plan,
      currentPeriodEnd: sub.current_period_end || undefined,
    };
  }

  // Also check profile plan directly as secondary confirmation
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single();

  const planId = normalizePlanId(profile?.plan);
  if (planId !== 'free') {
    return {
      isConfirmed: true,
      status: 'active',
      plan: planId,
    };
  }

  return {
    isConfirmed: false,
    status: sub?.status || 'pending',
  };
}
