'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { createServiceClient } from '@/lib/supabase/service';
import { cancelRazorpaySubscription } from '@/lib/razorpay';
import { sendSubscriptionCancelledEmail } from '@/lib/billing-emails';
import { logger } from '@/lib/logger';
import { NormalizedPlanId } from '@/lib/plans';
import { createSafeActionError } from '@/lib/security/safe-errors';

export interface CancelSubscriptionResult {
  success?: boolean;
  error?: string;
  refId?: string;
  effectiveEndDate?: string;
}

/**
 * Handles user-requested subscription cancellation at billing cycle end.
 * Preserves access until period conclusion; does not delete historical data.
 */
export async function cancelUserSubscriptionAction(): Promise<CancelSubscriptionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required' };
  }

  // 1. Fetch active subscription
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .maybeSingle();

  if (!sub) {
    return { error: 'No active paid subscription found to cancel.' };
  }

  try {
    // 2. Instruct Razorpay to cancel at end of current cycle
    await cancelRazorpaySubscription(sub.razorpay_subscription_id, true);

    const now = new Date();
    const periodEnd = sub.current_period_end
      ? new Date(sub.current_period_end)
      : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const serviceSupabase = createServiceClient();
    await serviceSupabase
      .from('subscriptions')
      .update({
        cancel_at_period_end: true,
        cancelled_at: now.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq('id', sub.id);

    const formattedEnd = periodEnd.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    // 3. Dispatch transactional cancellation email
    const { data: billing } = await supabase
      .from('billing_profiles')
      .select('email, full_name')
      .eq('user_id', user.id)
      .maybeSingle();

    if (billing) {
      await sendSubscriptionCancelledEmail({
        customerName: billing.full_name,
        customerEmail: billing.email,
        planId: sub.plan as NormalizedPlanId,
        effectiveEndDate: formattedEnd,
        subscriptionId: sub.razorpay_subscription_id,
      });
    }

    revalidatePath('/settings/billing');
    revalidatePath('/settings');
    revalidatePath('/dashboard');

    return { success: true, effectiveEndDate: formattedEnd };
  } catch (err: unknown) {
    return createSafeActionError(
      'cancelUserSubscriptionAction',
      err,
      'Unable to cancel subscription with payment provider. Please try again or reach out to support.'
    );
  }
}
