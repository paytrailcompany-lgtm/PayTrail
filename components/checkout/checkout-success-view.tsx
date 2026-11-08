'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { checkSubscriptionActivationAction } from '@/app/checkout/success/actions';
import { PRICING_PLANS, normalizePlanId } from '@/lib/plans';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { CheckCircle2, Loader2, ArrowRight, Sparkles, Clock, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CheckoutSuccessViewProps {
  subscriptionId: string;
}

export function CheckoutSuccessView({ subscriptionId }: CheckoutSuccessViewProps) {
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [activePlan, setActivePlan] = useState<string>('basic');
  const [pollCount, setPollCount] = useState(0);
  const [isTimedOut, setIsTimedOut] = useState(false);

  useEffect(() => {
    let timerId: NodeJS.Timeout | null = null;

    const poll = async () => {
      setPollCount((prev) => prev + 1);
      const res = await checkSubscriptionActivationAction(subscriptionId);

      if (res.isConfirmed) {
        setIsConfirmed(true);
        if (res.plan) setActivePlan(res.plan);
        if (timerId) clearInterval(timerId);
      } else if (pollCount > 8) {
        setIsTimedOut(true);
        if (timerId) clearInterval(timerId);
      }
    };

    poll();
    const interval = setInterval(poll, 2500);
    timerId = interval;

    return () => clearInterval(interval);
  }, [subscriptionId, pollCount]);

  const planConfig = PRICING_PLANS[normalizePlanId(activePlan)];

  return (
    <div className="max-w-xl mx-auto w-full my-12">
      <Card className="border-2 border-foreground shadow-hard bg-card text-center p-6 sm:p-8 space-y-6">
        {isConfirmed ? (
          <>
            <div className="size-16 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center border-2 border-emerald-400 animate-in zoom-in-75 duration-300">
              <CheckCircle2 className="size-8 stroke-[2.5]" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
                <Sparkles className="size-3" />
                Subscription Activated
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-black text-foreground">
                You&apos;re Officially on PayTrail {planConfig.name}!
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                Your payment was verified and processed securely. A payment confirmation receipt and welcome guide have been sent to your email.
              </p>
            </div>

            {/* Quick Actions */}
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Link
                  href="/dashboard"
                  className={cn(
                    buttonVariants({ variant: 'brand', size: 'lg' }),
                    'font-black text-xs uppercase tracking-wider justify-center gap-2 shadow-hard border-2 border-foreground min-h-[44px]'
                  )}
                >
                  Go to Dashboard
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="/studio"
                  className={cn(
                    buttonVariants({ variant: 'neo', size: 'lg' }),
                    'font-bold text-xs justify-center gap-2 min-h-[44px]'
                  )}
                >
                  Explore Viral Studio
                </Link>
              </div>

              <Link
                href="/settings/billing"
                className="block text-xs font-mono text-muted-foreground hover:text-foreground underline pt-2"
              >
                View billing details & invoice receipts &rarr;
              </Link>
            </div>
          </>
        ) : isTimedOut ? (
          <>
            <div className="size-16 rounded-full bg-amber-100 text-amber-700 mx-auto flex items-center justify-center border-2 border-amber-400">
              <Clock className="size-8" />
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl font-black text-foreground">
                Payment Received &bull; Confirming With Bank
              </h1>
              <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                We have received your payment instruction. Webhook reconciliation can take up to a minute depending on bank clearance. Your features will activate automatically.
              </p>
            </div>

            <div className="pt-2">
              <Link
                href="/dashboard"
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'lg' }),
                  'w-full font-bold text-xs justify-center min-h-[44px]'
                )}
              >
                Continue to Dashboard &rarr;
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="size-16 rounded-full bg-brand-tint text-brand-dark mx-auto flex items-center justify-center border-2 border-brand/40">
              <Loader2 className="size-8 animate-spin" />
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl font-black text-foreground">
                Confirming Your Subscription...
              </h1>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                Awaiting cryptographic confirmation from Razorpay webhook. Please do not close this window.
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 text-[11px] font-mono text-muted-foreground pt-2">
              <ShieldCheck className="size-4 text-brand" />
              <span>Verifying payment signature with service ledger</span>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
