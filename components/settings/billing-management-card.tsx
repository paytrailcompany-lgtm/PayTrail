'use client';

import * as React from 'react';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { PRICING_PLANS, normalizePlanId, NormalizedPlanId, BillingCycle } from '@/lib/plans';
import { cancelUserSubscriptionAction } from '@/app/(dashboard)/settings/billing/actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  CreditCard,
  Calendar,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ArrowRight,
  ShieldAlert,
  RotateCcw,
  HelpCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { siteConfig } from '@/lib/site-config';
import { SupportEmailLink } from '@/components/shared/support-email-link';
import { WhatsAppIcon } from '@/components/shared/social-icons';

interface PaymentHistoryItem {
  id: string;
  plan: string;
  billing_cycle: string;
  total_paise: number;
  status: string;
  razorpay_payment_id?: string | null;
  error_description?: string | null;
  created_at: string;
}

interface BillingManagementCardProps {
  currentPlan: string;
  subscription: {
    id: string;
    razorpaySubscriptionId: string;
    plan: NormalizedPlanId;
    billingCycle: BillingCycle;
    status: string;
    currentPeriodStart?: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
  paymentHistory: PaymentHistoryItem[];
  billingProfile: {
    fullName: string;
    email: string;
    phone: string;
    businessName?: string;
    gstin?: string | null;
    city: string;
    state: string;
  } | null;
}

export function BillingManagementCard({
  currentPlan,
  subscription,
  paymentHistory,
  billingProfile,
}: BillingManagementCardProps) {
  const [isPending, startTransition] = useTransition();
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const planId = normalizePlanId(currentPlan);
  const planConfig = PRICING_PLANS[planId];
  const isPaidPlan = planId !== 'free';

  const formattedStart = subscription?.currentPeriodStart
    ? new Date(subscription.currentPeriodStart).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  const formattedRenewal = subscription?.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  const hasPaymentIssue =
    subscription?.status === 'halted' ||
    subscription?.status === 'pending' ||
    paymentHistory[0]?.status === 'failed';

  const handleCancelSubscription = () => {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await cancelUserSubscriptionAction();
      if (res.success) {
        setCancelSuccess(res.effectiveEndDate || 'End of current cycle');
        setShowCancelModal(false);
      } else {
        setErrorMsg(res.error || 'Failed to cancel subscription.');
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. CURRENT SUBSCRIPTION CARD */}
      <Card className="border-2 border-foreground shadow-hard bg-card">
        <CardHeader className="border-b border-border pb-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-xl font-display font-black text-foreground">
                  Current Plan: {planConfig.name}
                </CardTitle>
                <Badge
                  className={cn(
                    'font-mono text-[10px] font-bold uppercase',
                    planId === 'pro'
                      ? 'bg-brand text-brand-foreground'
                      : planId === 'basic'
                      ? 'bg-foreground text-background'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {planConfig.name}
                </Badge>
              </div>
              <CardDescription className="text-xs text-muted-foreground mt-1">
                {planConfig.tagline}
              </CardDescription>
            </div>

            {/* Status Pill */}
            <div>
              {subscription?.cancelAtPeriodEnd || cancelSuccess ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-xs font-mono font-bold">
                  <AlertTriangle className="size-3" />
                  Cancelling at period end
                </span>
              ) : isPaidPlan && subscription?.status === 'active' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 text-xs font-mono font-bold">
                  <CheckCircle2 className="size-3" />
                  Active &bull; {subscription.billingCycle}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary text-muted-foreground border border-border text-xs font-mono font-bold">
                  Free Tier
                </span>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          {errorMsg && (
            <Alert variant="destructive" className="border-2 border-destructive">
              <AlertTriangle className="size-4" />
              <AlertTitle className="text-xs font-bold">Notice</AlertTitle>
              <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
            </Alert>
          )}

          {cancelSuccess && (
            <Alert className="border-2 border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200">
              <CheckCircle2 className="size-4 text-amber-600" />
              <AlertTitle className="text-xs font-bold font-mono">Cancellation Scheduled</AlertTitle>
              <AlertDescription className="text-xs">
                Your cancellation request has been recorded. You retain full access to all {planConfig.name} tools until {cancelSuccess}. No further automatic charges will occur.
              </AlertDescription>
            </Alert>
          )}

          {hasPaymentIssue && (
            <Alert variant="destructive" className="border-2 border-destructive">
              <AlertTriangle className="size-4" />
              <AlertTitle className="text-xs font-bold font-mono">Payment Action Required</AlertTitle>
              <AlertDescription className="text-xs">
                Your latest subscription charge failed or is pending authorization. Update your payment method to avoid service interruption.
              </AlertDescription>
            </Alert>
          )}

          {/* Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-3.5 rounded-xl border border-border bg-secondary/30 space-y-1">
              <span className="text-[10px] font-mono uppercase font-bold text-muted-foreground">
                Pricing Rate
              </span>
              <p className="font-display text-lg font-black text-foreground">
                {isPaidPlan
                  ? subscription?.billingCycle === 'yearly'
                    ? planConfig.priceYearlyFormatted + '/yr'
                    : planConfig.priceMonthlyFormatted + '/mo'
                  : '₹0 forever'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-border bg-secondary/30 space-y-1">
              <span className="text-[10px] font-mono uppercase font-bold text-muted-foreground">
                Started On
              </span>
              <p className="font-mono text-sm font-bold text-foreground">
                {formattedStart || 'N/A'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-border bg-secondary/30 space-y-1">
              <span className="text-[10px] font-mono uppercase font-bold text-muted-foreground">
                {subscription?.cancelAtPeriodEnd ? 'Access Valid Until' : 'Next Renewal Date'}
              </span>
              <p className="font-mono text-sm font-bold text-foreground">
                {formattedRenewal || 'N/A (Free)'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-border bg-secondary/30 space-y-1">
              <span className="text-[10px] font-mono uppercase font-bold text-muted-foreground">
                Payment Provider
              </span>
              <p className="font-mono text-xs font-bold text-foreground flex items-center gap-1.5 pt-0.5">
                <CreditCard className="size-3.5 text-brand" />
                Razorpay Automated
              </p>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
            <div className="flex items-center gap-3">
              <Link
                href="/#pricing"
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'sm' }),
                  'font-bold text-xs gap-1.5 border-2 border-foreground shadow-hard min-h-[40px]'
                )}
              >
                <Sparkles className="size-3.5" />
                Change / Upgrade Plan
              </Link>

              {isPaidPlan && (
                <Link
                  href={`/checkout?plan=${planId}&billing=${subscription?.billingCycle || 'monthly'}`}
                  className={cn(
                    buttonVariants({ variant: 'outline', size: 'sm' }),
                    'font-bold text-xs gap-1.5 border-2 border-foreground min-h-[40px]'
                  )}
                >
                  <RotateCcw className="size-3.5" />
                  Update Payment Method
                </Link>
              )}
            </div>

            {isPaidPlan && !subscription?.cancelAtPeriodEnd && !cancelSuccess && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setShowCancelModal(true)}
                className="font-bold text-xs min-h-[40px]"
              >
                Cancel Subscription
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. BILLING PROFILE SUMMARY */}
      {billingProfile && (
        <Card className="border-2 border-foreground shadow-hard bg-card">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-display font-black text-foreground">
                  Billing Profile & Tax Details
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground mt-0.5">
                  Appears on your official GST receipts and invoices.
                </CardDescription>
              </div>
              <Link
                href="/checkout?plan=basic&billing=monthly"
                className="text-xs font-mono font-bold text-brand-dark underline"
              >
                Edit Details
              </Link>
            </div>
          </CardHeader>
          <CardContent className="pt-4 text-xs font-mono grid grid-cols-1 sm:grid-cols-2 gap-3 text-muted-foreground">
            <div>
              <span className="text-foreground font-bold">Name:</span> {billingProfile.fullName}
            </div>
            <div>
              <span className="text-foreground font-bold">Email:</span> {billingProfile.email}
            </div>
            <div>
              <span className="text-foreground font-bold">Phone:</span> {billingProfile.phone}
            </div>
            <div>
              <span className="text-foreground font-bold">Business:</span>{' '}
              {billingProfile.businessName || 'Individual Creator'}
            </div>
            <div>
              <span className="text-foreground font-bold">GSTIN:</span>{' '}
              {billingProfile.gstin || 'Unregistered'}
            </div>
            <div>
              <span className="text-foreground font-bold">Location:</span> {billingProfile.city},{' '}
              {billingProfile.state}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. PAYMENT HISTORY TABLE */}
      <Card className="border-2 border-foreground shadow-hard bg-card">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base font-display font-black text-foreground">
            Payment & Invoice Receipts
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            Log of subscription charges processed for your PayTrail account.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 p-0 sm:p-4">
          {paymentHistory.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground font-mono">
              No subscription charges logged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border font-mono text-[11px] text-muted-foreground uppercase">
                    <th className="p-3">Date</th>
                    <th className="p-3">Plan</th>
                    <th className="p-3">Cycle</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  {paymentHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/30">
                      <td className="p-3">
                        {new Date(item.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="p-3 font-bold uppercase">{item.plan}</td>
                      <td className="p-3 capitalize">{item.billing_cycle}</td>
                      <td className="p-3 font-bold">
                        ₹{(item.total_paise / 100).toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-right">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded text-[10px] font-bold uppercase',
                            item.status === 'completed' || item.status === 'captured'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : item.status === 'failed'
                              ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                              : item.status === 'refunded'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3.5. QUIET BILLING & REFUND SUPPORT LINE */}
      <div className="text-center p-4 rounded-xl border border-border/80 bg-card/60 text-xs text-muted-foreground flex flex-wrap items-center justify-center gap-1.5">
        <span>Need help with billing or a refund?</span>
        <span>Contact support at</span>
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
              <WhatsAppIcon className="size-3.5 inline shrink-0" />
              <span>WhatsApp</span>
            </a>
          </>
        )}
        <span>&bull;</span>
        <Link href="/help" className="text-brand font-semibold hover:underline inline-flex items-center gap-0.5">
          <HelpCircle className="size-3 inline shrink-0" />
          <span>Visit Help &amp; Support</span>
        </Link>
      </div>

      {/* 4. CANCEL CONFIRMATION MODAL */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="max-w-md w-full border-2 border-foreground shadow-hard bg-card p-6 space-y-4">
            <div className="size-12 rounded-full bg-destructive/10 text-destructive mx-auto flex items-center justify-center border-2 border-destructive/30">
              <ShieldAlert className="size-6" />
            </div>
            <div className="text-center space-y-1.5">
              <CardTitle className="text-lg font-bold font-display">
                Cancel {planConfig.name} Subscription?
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground leading-relaxed">
                Your subscription will not renew at the end of your billing cycle. You will retain full access until {formattedRenewal || 'the cycle ends'}.
              </CardDescription>
            </div>

            <div className="rounded-xl bg-secondary/50 p-3.5 border border-border text-xs text-foreground/90 space-y-2">
              <p className="font-bold font-mono text-[11px] uppercase text-brand-dark">
                What happens to your creator data:
              </p>
              <ul className="space-y-1 list-disc pl-4 text-[11px] text-muted-foreground">
                <li>Existing deals, invoices, and milestones are <strong>never deleted</strong>.</li>
                <li>Your Viral Studio hooks and saved folders remain preserved.</li>
                <li>After period end, automated WhatsApp reminders will pause.</li>
              </ul>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCancelModal(false)}
                className="w-1/2 border-2 border-foreground text-xs font-bold min-h-[44px]"
              >
                Keep My Plan
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isPending}
                onClick={handleCancelSubscription}
                className="w-1/2 text-xs font-bold min-h-[44px]"
              >
                {isPending ? <Loader2 className="size-4 animate-spin" /> : 'Confirm Cancel'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
