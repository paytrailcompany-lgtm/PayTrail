'use client';

import * as React from 'react';
import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  PRICING_PLANS,
  PRICING_CONFIG,
  calculateSubscriptionPrice,
  NormalizedPlanId,
  BillingCycle,
} from '@/lib/plans';
import {
  INDIAN_STATES,
  billingFormSchema,
  BillingFormValues,
} from '@/lib/validations/billing';
import {
  initiateCheckoutAction,
  verifyCheckoutPaymentAction,
} from '@/app/checkout/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { siteConfig } from '@/lib/site-config';
import { SupportEmailLink } from '@/components/shared/support-email-link';
import {
  ShieldCheck,
  Lock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Info,
  Calendar,
} from 'lucide-react';
import { cn } from '@/lib/utils';

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (response: unknown) => void) => void;
    };
  }
}

interface CheckoutFormProps {
  planId: NormalizedPlanId;
  billingCycle: BillingCycle;
  initialProfile: Partial<BillingFormValues> | null;
  userEmail: string;
}

export function CheckoutForm({
  planId,
  billingCycle,
  initialProfile,
  userEmail,
}: CheckoutFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const plan = PRICING_PLANS[planId];
  const pricing = calculateSubscriptionPrice(planId, billingCycle);

  const [formData, setFormData] = useState<BillingFormValues>({
    fullName: initialProfile?.fullName || '',
    email: initialProfile?.email || userEmail || '',
    phone: initialProfile?.phone || '',
    businessName: initialProfile?.businessName || '',
    gstin: initialProfile?.gstin || '',
    addressLine1: initialProfile?.addressLine1 || '',
    addressLine2: initialProfile?.addressLine2 || '',
    city: initialProfile?.city || '',
    state: (initialProfile?.state as BillingFormValues['state']) || 'Maharashtra',
    postalCode: initialProfile?.postalCode || '',
    country: 'India',
    acceptTerms: true,
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isRazorpayReady, setIsRazorpayReady] = useState(false);
  const [gatewayActivation, setGatewayActivation] = useState<{
    subscriptionId: string;
  } | null>(null);

  // Load Razorpay Checkout Script
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => setIsRazorpayReady(true);
    script.onerror = () => setIsRazorpayReady(false);
    document.body.appendChild(script);

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  const handleChange = (
    field: keyof BillingFormValues,
    value: string | boolean
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const nextRenewalDate = new Date();
  if (billingCycle === 'yearly') {
    nextRenewalDate.setFullYear(nextRenewalDate.getFullYear() + 1);
  } else {
    nextRenewalDate.setMonth(nextRenewalDate.getMonth() + 1);
  }
  const formattedRenewal = nextRenewalDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    setFieldErrors({});

    const val = billingFormSchema.safeParse(formData);
    if (!val.success) {
      setFieldErrors(val.error.flatten().fieldErrors);
      setGeneralError('Please review and correct the required billing fields.');
      return;
    }

    startTransition(async () => {
      const res = await initiateCheckoutAction(planId, billingCycle, formData);

      if (res.error) {
        setGeneralError(res.error);
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        return;
      }

      if (!res.subscriptionId) {
        setGeneralError('Could not initialize subscription. Please try again.');
        return;
      }

      if (!window.Razorpay) {
        setGeneralError('Razorpay Checkout failed to load. Please refresh the page and try again.');
        return;
      }

      // Open Razorpay Checkout Modal
      const options = {
        key: res.razorpayKeyId,
        subscription_id: res.subscriptionId,
        name: 'PayTrail Creator Finance',
        description: `${plan.name} Plan (${billingCycle === 'yearly' ? 'Annual' : 'Monthly'})`,
        image: '/images/logo-mark.webp',
        prefill: res.customerPrefill,
        theme: {
          color: '#FF5A1F', // PayTrail Neo-Orange (Strictly NO purple/violet)
        },
        modal: {
          ondismiss: () => {
            setGeneralError('Payment window closed. You have not been charged.');
          },
        },
        handler: async function (response: {
          razorpay_payment_id: string;
          razorpay_subscription_id: string;
          razorpay_signature: string;
        }) {
          const verifyRes = await verifyCheckoutPaymentAction({
            subscriptionId: response.razorpay_subscription_id,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });

          if (verifyRes.success) {
            router.push(`/checkout/success?sub=${response.razorpay_subscription_id}`);
          } else {
            setGeneralError(
              verifyRes.error ||
                `Payment confirmation encountered an issue. Please contact support at ${siteConfig.supportEmail || 'our support desk'}.`
            );
          }
        },
      };

      try {
        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (failure: unknown) => {
          const errObj = failure as { error?: { description?: string } };
          setGeneralError(
            errObj?.error?.description || 'Payment failed. Please try again with another payment method.'
          );
        });
        rzp.open();
      } catch (err: unknown) {
        setGeneralError(`Payment checkout could not open: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* LEFT COLUMN: Billing Details Form (7 cols) */}
      <div className="lg:col-span-7 space-y-6">
        <Card className="border-2 border-foreground shadow-hard bg-card">
          <CardHeader className="border-b border-border pb-5">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-xl font-display font-black text-foreground">
                  Billing Details
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground mt-1">
                  Enter your official details for GST tax receipts and subscription invoices.
                </CardDescription>
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-brand-tint border border-brand/30 text-brand-dark font-mono text-[11px] font-bold">
                <Lock className="size-3" />
                256-Bit Encrypted
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              {generalError && (
                <Alert variant="destructive" className="border-2 border-destructive">
                  <AlertCircle className="size-4" />
                  <AlertTitle className="font-bold text-xs">Checkout Notice</AlertTitle>
                  <AlertDescription className="text-xs">{generalError}</AlertDescription>
                </Alert>
              )}

              {/* Full Name & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fullName" className="text-xs font-bold font-mono">
                    Full Name *
                  </Label>
                  <Input
                    id="fullName"
                    value={formData.fullName}
                    onChange={(e) => handleChange('fullName', e.target.value)}
                    placeholder="Aditi Sharma"
                    className={cn(
                      'border-2 border-foreground bg-background text-sm min-h-[44px]',
                      fieldErrors.fullName && 'border-destructive'
                    )}
                    required
                  />
                  {fieldErrors.fullName && (
                    <p className="text-[11px] text-destructive font-mono">
                      {fieldErrors.fullName[0]}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-bold font-mono">
                    Billing Email *
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    placeholder="aditi@creator.com"
                    className={cn(
                      'border-2 border-foreground bg-background text-sm min-h-[44px]',
                      fieldErrors.email && 'border-destructive'
                    )}
                    required
                  />
                  {fieldErrors.email && (
                    <p className="text-[11px] text-destructive font-mono">
                      {fieldErrors.email[0]}
                    </p>
                  )}
                </div>
              </div>

              {/* Phone & Business Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-xs font-bold font-mono">
                    Phone Number (WhatsApp) *
                  </Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => handleChange('phone', e.target.value)}
                    placeholder="9876543210"
                    className={cn(
                      'border-2 border-foreground bg-background text-sm min-h-[44px]',
                      fieldErrors.phone && 'border-destructive'
                    )}
                    required
                  />
                  {fieldErrors.phone && (
                    <p className="text-[11px] text-destructive font-mono">
                      {fieldErrors.phone[0]}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="businessName" className="text-xs font-bold font-mono">
                    Business / Brand Name (Optional)
                  </Label>
                  <Input
                    id="businessName"
                    value={formData.businessName}
                    onChange={(e) => handleChange('businessName', e.target.value)}
                    placeholder="Aditi Media Productions"
                    className="border-2 border-foreground bg-background text-sm min-h-[44px]"
                  />
                </div>
              </div>

              {/* GSTIN (Optional) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="gstin" className="text-xs font-bold font-mono">
                    GSTIN (Optional)
                  </Label>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    For 18% Input Tax Credit
                  </span>
                </div>
                <Input
                  id="gstin"
                  value={formData.gstin}
                  onChange={(e) => handleChange('gstin', e.target.value.toUpperCase())}
                  placeholder="27ABCDE1234F1Z5"
                  className={cn(
                    'border-2 border-foreground bg-background text-sm font-mono uppercase min-h-[44px]',
                    fieldErrors.gstin && 'border-destructive'
                  )}
                  maxLength={15}
                />
                {fieldErrors.gstin && (
                  <p className="text-[11px] text-destructive font-mono">
                    {fieldErrors.gstin[0]}
                  </p>
                )}
              </div>

              {/* Address Line 1 */}
              <div className="space-y-1.5">
                <Label htmlFor="addressLine1" className="text-xs font-bold font-mono">
                  Billing Street Address *
                </Label>
                <Input
                  id="addressLine1"
                  value={formData.addressLine1}
                  onChange={(e) => handleChange('addressLine1', e.target.value)}
                  placeholder="Flat 402, Creator Hub, Bandra West"
                  className={cn(
                    'border-2 border-foreground bg-background text-sm min-h-[44px]',
                    fieldErrors.addressLine1 && 'border-destructive'
                  )}
                  required
                />
                {fieldErrors.addressLine1 && (
                  <p className="text-[11px] text-destructive font-mono">
                    {fieldErrors.addressLine1[0]}
                  </p>
                )}
              </div>

              {/* City, State & PIN */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="city" className="text-xs font-bold font-mono">
                    City *
                  </Label>
                  <Input
                    id="city"
                    value={formData.city}
                    onChange={(e) => handleChange('city', e.target.value)}
                    placeholder="Mumbai"
                    className={cn(
                      'border-2 border-foreground bg-background text-sm min-h-[44px]',
                      fieldErrors.city && 'border-destructive'
                    )}
                    required
                  />
                  {fieldErrors.city && (
                    <p className="text-[11px] text-destructive font-mono">
                      {fieldErrors.city[0]}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="state" className="text-xs font-bold font-mono">
                    State *
                  </Label>
                  <select
                    id="state"
                    value={formData.state}
                    onChange={(e) => handleChange('state', e.target.value)}
                    className={cn(
                      'w-full rounded-md border-2 border-foreground bg-background px-3 text-xs font-medium text-foreground min-h-[44px] focus:outline-hidden',
                      fieldErrors.state && 'border-destructive'
                    )}
                    required
                  >
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.state && (
                    <p className="text-[11px] text-destructive font-mono">
                      {fieldErrors.state[0]}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="postalCode" className="text-xs font-bold font-mono">
                    PIN Code *
                  </Label>
                  <Input
                    id="postalCode"
                    value={formData.postalCode}
                    onChange={(e) => handleChange('postalCode', e.target.value)}
                    placeholder="400050"
                    maxLength={6}
                    className={cn(
                      'border-2 border-foreground bg-background text-sm font-mono min-h-[44px]',
                      fieldErrors.postalCode && 'border-destructive'
                    )}
                    required
                  />
                  {fieldErrors.postalCode && (
                    <p className="text-[11px] text-destructive font-mono">
                      {fieldErrors.postalCode[0]}
                    </p>
                  )}
                </div>
              </div>

              {/* Terms Checkbox */}
              <div className="pt-3 border-t border-border">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs leading-relaxed text-foreground/90">
                  <input
                    type="checkbox"
                    checked={formData.acceptTerms}
                    onChange={(e) => handleChange('acceptTerms', e.target.checked)}
                    className="size-4 mt-0.5 rounded border-2 border-foreground text-brand focus:ring-brand accent-brand"
                    required
                  />
                  <span>
                    I accept PayTrail&apos;s{' '}
                    <Link href="/terms" target="_blank" className="font-bold underline text-brand-dark">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link href="/privacy" target="_blank" className="font-bold underline text-brand-dark">
                      Privacy Policy
                    </Link>
                    . I understand that this plan renews automatically until cancelled in Billing settings.
                  </span>
                </label>
                {fieldErrors.acceptTerms && (
                  <p className="text-[11px] text-destructive font-mono mt-1">
                    {fieldErrors.acceptTerms[0]}
                  </p>
                )}
              </div>

              {/* Razorpay Note */}
              <div className="rounded-xl bg-secondary/50 p-3.5 border border-border flex items-start gap-2.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  No payment details are collected here. Razorpay aggregates UPI, Cards, and NetBanking on their secure RBI-authorized payment screen.
                </span>
              </div>

              {/* Coming Soon: Gateway Activation Notice */}
              {gatewayActivation && (
                <div className="p-4 rounded-xl border-2 border-foreground bg-card text-foreground space-y-3 shadow-hard">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-brand text-brand-foreground font-mono text-[10px] font-bold uppercase tracking-wider">
                      Coming soon
                    </Badge>
                    <span className="font-display font-bold text-xs text-foreground">
                      Direct Gateway Checkout Activation
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Automated Razorpay recurring checkout for {plan.name} ({billingCycle}) is currently in final aggregator onboarding compliance.
                  </p>
                  <div className="text-[11px] font-mono bg-muted/60 p-2.5 rounded-lg border border-border">
                    <span className="text-muted-foreground">Checkout Registration ID:</span>{' '}
                    <code className="font-bold text-foreground">{gatewayActivation.subscriptionId}</code>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    To activate your Pro tier access immediately or settle via direct invoice, please reach out to our desk:{' '}
                    <SupportEmailLink variant="minimal" showIcon={false} />.
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={isPending}
                  className="w-full bg-brand text-brand-foreground hover:bg-brand-dark font-black text-sm uppercase tracking-wider gap-2 shadow-hard border-2 border-foreground min-h-[48px] touch-manipulation"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Connecting to Razorpay...
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" />
                      Proceed to Secure Payment &bull; ₹{pricing.totalAmountINR.toLocaleString('en-IN')}
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* RIGHT COLUMN: Order Review Summary (5 cols) */}
      <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-8">
        <Card className="border-2 border-foreground shadow-hard bg-card">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-display font-black text-foreground">
                Order Review
              </CardTitle>
              <Badge className="bg-brand text-brand-foreground font-mono font-bold uppercase text-[10px]">
                {plan.name} Tier
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="pt-5 space-y-5">
            {/* Plan Info Card */}
            <div className="p-4 rounded-xl border border-border bg-secondary/40 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-foreground">{plan.name} Plan</h4>
                  <p className="text-xs text-muted-foreground capitalize">
                    {billingCycle} billing cycle
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-display text-xl font-black text-foreground">
                    ₹{pricing.basePriceINR.toLocaleString('en-IN')}
                  </span>
                  <div className="text-[10px] text-muted-foreground font-mono">
                    /{pricing.renewalCycleLabel}
                  </div>
                </div>
              </div>

              {billingCycle === 'yearly' && (
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 font-mono flex items-center gap-1">
                  <Sparkles className="size-3" />
                  Includes ~2 Months Free vs. monthly billing
                </div>
              )}
            </div>

            {/* Price Breakdown */}
            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between text-muted-foreground">
                <span>Base Subscription:</span>
                <span className="text-foreground font-bold">
                  ₹{pricing.basePriceINR.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>
                  Goods & Services Tax ({pricing.gstRatePercent}% GST):
                </span>
                <span className="text-foreground font-bold">
                  ₹{pricing.gstAmountINR.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="pt-2 border-t border-border flex justify-between text-sm font-bold">
                <span className="text-foreground">Total Payable:</span>
                <span className="text-brand-dark font-black text-base">
                  ₹{pricing.totalAmountINR.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Renewal Note */}
            <div className="rounded-xl border border-border/80 bg-background p-3 text-xs text-muted-foreground space-y-1.5 font-mono">
              <div className="flex items-center gap-1.5 text-foreground font-bold text-[11px]">
                <Calendar className="size-3.5 text-brand" />
                Next Renewal Date: {formattedRenewal}
              </div>
              <p className="text-[10px] leading-relaxed">
                Renews at ₹{pricing.totalAmountINR.toLocaleString('en-IN')}/{pricing.renewalCycleLabel} automatically until cancelled. No cancellation penalty or minimum commitment.
              </p>
            </div>

            {/* Unlocked Highlights */}
            <div className="space-y-2 pt-2 border-t border-border">
              <p className="font-mono text-xs uppercase font-bold text-foreground tracking-wider">
                Key Unlocked Entitlements:
              </p>
              <ul className="space-y-1.5 text-xs text-foreground/90">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>
                    {plan.limits.activeDeals === 'unlimited'
                      ? 'Unlimited active deals'
                      : `Up to ${plan.limits.activeDeals} active brand deals`}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>
                    {plan.limits.invoicesPerMonth === 'unlimited'
                      ? 'Unlimited GST/TDS tax invoices'
                      : `${plan.limits.invoicesPerMonth} GST invoices / month`}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>
                    {plan.limits.whatsappBusinessReminders.monthlyLimit} automated WhatsApp reminders / month
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                  <span>
                    Viral Studio: {plan.studio.captionsPerMonth} Captions & {plan.studio.hashtagsPerMonth} Hashtags / mo
                  </span>
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
