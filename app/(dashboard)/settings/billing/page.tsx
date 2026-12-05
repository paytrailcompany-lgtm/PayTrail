import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { BillingManagementCard } from '@/components/settings/billing-management-card';
import { buttonVariants } from '@/components/ui/button';
import { ArrowLeft, CreditCard } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NormalizedPlanId, BillingCycle } from '@/lib/plans';

export const metadata = {
  title: 'Subscription & Billing | PayTrail',
  description: 'Manage creator subscription tier, payment cycle, tax details, and invoices.',
};

export default async function BillingSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan, full_name, business_name')
    .eq('id', user.id)
    .single();

  // 2. Fetch active or latest subscription
  const { data: subData } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  // 3. Fetch authoritative payment history from subscription_payments ledger (fallback to pending_checkout)
  const { data: paymentsData } = await supabase
    .from('subscription_payments')
    .select('id, razorpay_payment_id, plan_id, billing_interval, amount_paise, payment_status, error_description, paid_at, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  const { data: checkoutFallback } = !paymentsData || paymentsData.length === 0
    ? await supabase
        .from('pending_checkout')
        .select('id, razorpay_payment_id, plan, billing_cycle, total_paise, status, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
    : { data: [] };

  const historyData =
    paymentsData && paymentsData.length > 0
      ? paymentsData.map((p) => ({
          id: p.id,
          plan: p.plan_id || 'basic',
          billing_cycle: p.billing_interval || 'monthly',
          total_paise: p.amount_paise,
          status: p.payment_status,
          razorpay_payment_id: p.razorpay_payment_id,
          error_description: p.error_description,
          created_at: p.paid_at || p.created_at,
        }))
      : (checkoutFallback || []).map((c) => ({
          id: c.id,
          plan: c.plan,
          billing_cycle: c.billing_cycle,
          total_paise: c.total_paise,
          status: c.status,
          razorpay_payment_id: c.razorpay_payment_id,
          error_description: null,
          created_at: c.created_at,
        }));

  // 4. Fetch billing profile
  const { data: billingData } = await supabase
    .from('billing_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  const currentPlan = profile?.plan || 'free';

  const subscription = subData
    ? {
        id: subData.id,
        razorpaySubscriptionId: subData.razorpay_subscription_id,
        plan: subData.plan as NormalizedPlanId,
        billingCycle: subData.billing_cycle as BillingCycle,
        status: subData.status,
        currentPeriodStart: subData.current_period_start,
        currentPeriodEnd: subData.current_period_end,
        cancelAtPeriodEnd: subData.cancel_at_period_end,
      }
    : null;

  const billingProfile = billingData
    ? {
        fullName: billingData.full_name,
        email: billingData.email,
        phone: billingData.phone,
        businessName: billingData.business_name,
        gstin: billingData.gstin,
        city: billingData.city,
        state: billingData.state,
      }
    : null;

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b-2 border-foreground/15">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className={cn(
                buttonVariants({ variant: 'outline', size: 'sm' }),
                'gap-1 font-mono text-xs border-2 border-foreground shadow-xs font-bold'
              )}
            >
              <ArrowLeft className="size-3.5" />
              Settings
            </Link>
            <h1 className="font-display text-2xl sm:text-3xl font-black text-foreground">
              Subscription & Billing
            </h1>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Manage your creator subscription, payment schedules, and GST receipts.
          </p>
        </div>

        <Link
          href="/#pricing"
          className={cn(
            buttonVariants({ variant: 'neo', size: 'sm' }),
            'font-bold text-xs gap-1.5'
          )}
        >
          Compare All Plans &rarr;
        </Link>
      </div>

      {/* Main Billing Management Card */}
      <BillingManagementCard
        currentPlan={currentPlan}
        subscription={subscription}
        paymentHistory={historyData || []}
        billingProfile={billingProfile}
      />
    </div>
  );
}
