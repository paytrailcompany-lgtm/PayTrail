import { redirect } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/server';
import { normalizePlanId, PRICING_PLANS, BillingCycle } from '@/lib/plans';
import { CheckoutForm } from '@/components/checkout/checkout-form';
import { getExistingBillingProfileAction } from '@/app/checkout/actions';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { ArrowLeft, ShieldCheck, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { siteConfig } from '@/lib/site-config';
import { SupportEmailLink } from '@/components/shared/support-email-link';
import { WhatsAppIcon } from '@/components/shared/social-icons';

export const metadata = {
  title: 'Secure Checkout | PayTrail',
  description: 'Complete your PayTrail subscription and unlock automated creator finance tools.',
};

interface CheckoutPageProps {
  searchParams: Promise<{
    plan?: string;
    billing?: string;
  }>;
}

export default async function CheckoutPage({ searchParams }: CheckoutPageProps) {
  const params = await searchParams;
  const rawPlan = params.plan || 'basic';
  const planId = normalizePlanId(rawPlan);
  const billingCycle: BillingCycle = params.billing === 'yearly' ? 'yearly' : 'monthly';

  // Free tier does not go through Razorpay checkout
  if (planId === 'free') {
    redirect('/signup?plan=free');
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If user is not authenticated, preserve their choice and redirect to sign in / sign up
  if (!user) {
    const returnUrl = encodeURIComponent(`/checkout?plan=${planId}&billing=${billingCycle}`);
    redirect(`/login?redirectTo=${returnUrl}`);
  }

  // Check if user already has an active paid subscription
  const { data: activeSub } = await supabase
    .from('subscriptions')
    .select('id, plan, billing_cycle, status, current_period_end')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .maybeSingle();

  const isDuplicateSamePlan =
    activeSub &&
    activeSub.plan === planId &&
    activeSub.billing_cycle === billingCycle;

  const { billingProfile, userEmail } = await getExistingBillingProfileAction();

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col justify-between py-6 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto w-full space-y-8">
        {/* Top Navigation */}
        <header className="flex items-center justify-between pb-6 border-b-2 border-foreground/15">
          <div className="flex items-center gap-4">
            <Link
              href="/#pricing"
              className={cn(
                buttonVariants({ variant: 'outline', size: 'sm' }),
                'gap-1.5 font-mono text-xs border-2 border-foreground shadow-xs font-bold'
              )}
            >
              <ArrowLeft className="size-3.5" />
              <span>Back to Plans</span>
            </Link>

            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="size-10 rounded-xl bg-white border-2 border-foreground shadow-hard flex items-center justify-center p-0.5 overflow-hidden">
                <Image
                  src="/images/logo-mark.webp"
                  alt="PayTrail"
                  width={36}
                  height={36}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="font-display font-black text-xl tracking-tight text-foreground">
                PayTrail
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
              <ShieldCheck className="size-4 text-emerald-600" />
              <span>RBI-Authorized Gateway</span>
            </div>
            <ThemeToggle variant="dropdown" />
          </div>
        </header>

        {/* Duplicate Subscription Notice */}
        {isDuplicateSamePlan ? (
          <Card className="max-w-xl mx-auto border-2 border-foreground shadow-hard bg-card p-6 text-center space-y-4">
            <div className="size-12 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center border-2 border-emerald-400">
              <Sparkles className="size-6" />
            </div>
            <CardHeader className="p-0">
              <CardTitle className="text-xl font-bold font-display">
                You Already Have an Active {PRICING_PLANS[planId].name} Plan
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-1">
                Your account is currently subscribed to this plan. You do not need to pay twice.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 pt-2 space-y-3">
              <p className="text-xs font-mono text-muted-foreground">
                Current cycle: {activeSub.billing_cycle} &bull; Valid until:{' '}
                {activeSub.current_period_end
                  ? new Date(activeSub.current_period_end).toLocaleDateString('en-IN')
                  : 'Active'}
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Link
                  href="/dashboard"
                  className={cn(buttonVariants({ variant: 'neo', size: 'default' }), 'text-xs font-bold')}
                >
                  Go to Dashboard
                </Link>
                <Link
                  href="/settings/billing"
                  className={cn(buttonVariants({ variant: 'brand', size: 'default' }), 'text-xs font-bold')}
                >
                  Manage Billing
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <main>
            <CheckoutForm
              planId={planId}
              billingCycle={billingCycle}
              initialProfile={billingProfile}
              userEmail={userEmail}
            />
          </main>
        )}
      </div>

      {/* Footer */}
      <footer className="max-w-6xl mx-auto w-full pt-10 text-center text-xs text-muted-foreground font-mono space-y-1">
        <p>PayTrail Creator Finance &bull; 256-bit SSL Encrypted &bull; Direct Settlement</p>
        <div className="text-[11px] text-muted-foreground/80 flex flex-wrap items-center justify-center gap-1.5">
          <span>Need help with your subscription? Reach us directly at</span>
          <SupportEmailLink variant="minimal" showIcon={false} />
          {siteConfig.hasWhatsApp && siteConfig.defaultWhatsAppUrl && (
            <>
              <span>or via</span>
              <a
                href={siteConfig.defaultWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
              >
                <WhatsAppIcon className="size-3 inline shrink-0" />
                <span>WhatsApp</span>
              </a>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
