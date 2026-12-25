'use client';

import { useState, Fragment } from 'react';
import Link from 'next/link';
import { Check, X, ArrowRight, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import { PRICING_PLANS, PRICING_CONFIG, COMPARISON_TABLE, BillingCycle, PlanConfig, calculateSubscriptionPrice } from '@/lib/plans';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function PricingSection() {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [showComparison, setShowComparison] = useState(false);

  const plans: PlanConfig[] = [
    PRICING_PLANS.free,
    PRICING_PLANS.basic,
    PRICING_PLANS.pro,
  ];

  return (
    <section id="pricing" className="landing-section border-b border-foreground/15 bg-background relative overflow-x-clip">
      <div className="landing-container space-y-12">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            Simple, Transparent Creator Pricing
          </div>
          <h2 className="font-display landing-heading font-black tracking-tight text-foreground">
            Invest in Peace of Mind
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed">
            One saved payment or eliminated tax penalty pays for PayTrail for an entire year.
          </p>

          {/* Monthly / Yearly Billing Toggle */}
          <div className="pt-4 flex items-center justify-center">
            <div className="inline-flex items-center gap-2 rounded-xl border-2 border-foreground bg-card p-1 shadow-hard">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={cn(
                  'px-4 py-2 rounded-lg text-xs font-bold transition-all min-h-[40px] touch-manipulation',
                  billingCycle === 'monthly'
                    ? 'bg-foreground text-background shadow-xs'
                    : 'text-foreground/70 hover:text-foreground'
                )}
              >
                Monthly billing
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={cn(
                  'px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 min-h-[40px] touch-manipulation',
                  billingCycle === 'yearly'
                    ? 'bg-foreground text-background shadow-xs'
                    : 'text-foreground/70 hover:text-foreground'
                )}
              >
                <span>Yearly billing</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-brand text-brand-foreground font-black">
                  ~2 MONTHS FREE
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* 3 Pricing Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch max-w-6xl mx-auto">
          {plans.map((plan) => {
            const isMiddlePopular = plan.popular;
            const price =
              billingCycle === 'yearly'
                ? plan.priceYearlyPerMonthFormatted
                : plan.priceMonthlyFormatted;
            const periodText = plan.id === 'free' ? 'forever' : '/month';

            const priceBreakdown =
              plan.id !== 'free'
                ? calculateSubscriptionPrice(plan.id, billingCycle)
                : null;
            const targetUrl =
              plan.id === 'free'
                ? '/signup?plan=free'
                : `/checkout?plan=${plan.id}&billing=${billingCycle}`;

            return (
              <div
                key={plan.id}
                className={cn(
                  'relative rounded-2xl bg-card p-7 flex flex-col justify-between transition-all duration-300',
                  isMiddlePopular
                    ? 'order-first lg:order-none border-2 border-brand shadow-hard-orange lg:-translate-y-2'
                    : 'border-2 border-foreground shadow-hard'
                )}
              >
                {/* Popular Pill for Middle Plan */}
                {isMiddlePopular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-brand text-brand-foreground border-2 border-foreground shadow-xs text-xs font-mono font-black uppercase tracking-wider flex items-center gap-1">
                    <Sparkles className="size-3" />
                    Most Popular
                  </div>
                )}

                <div className="space-y-6">
                  {/* Plan Header */}
                  <div>
                    <h3 className="font-display text-2xl font-black text-foreground">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1.5 min-h-[32px] leading-relaxed">
                      {plan.tagline}
                    </p>
                  </div>

                  {/* Price Display */}
                  <div className="pt-2 pb-4 border-b border-border">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-display text-4xl sm:text-5xl font-black text-foreground tracking-tight">
                        {price}
                      </span>
                      <span className="text-xs font-mono text-muted-foreground">
                        {periodText}
                      </span>
                    </div>
                    {plan.id !== 'free' && priceBreakdown && (
                      <div className="text-[11px] font-mono text-muted-foreground mt-1.5 space-y-0.5">
                        {billingCycle === 'yearly' && (
                          <div className="text-emerald-700 dark:text-emerald-400 font-bold">
                            Billed annually at {plan.priceYearlyFormatted}/yr (Saves ~17%)
                          </div>
                        )}
                        <div>
                          Total incl. {priceBreakdown.gstRatePercent}% GST:{' '}
                          <strong className="text-foreground">
                            ₹{priceBreakdown.totalAmountINR.toLocaleString('en-IN')}/{priceBreakdown.renewalCycleLabel}
                          </strong>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Features List */}
                  <div className="space-y-3">
                    <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground font-bold">
                      What&apos;s Included:
                    </div>
                    <ul className="space-y-2.5 text-xs">
                      {plan.features.map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          {feature.included ? (
                            <div className="size-4 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                              <Check className="size-2.5 stroke-[3]" />
                            </div>
                          ) : (
                            <div className="size-4 rounded-full bg-muted text-muted-foreground flex items-center justify-center shrink-0 mt-0.5">
                              <X className="size-2.5 stroke-[2]" />
                            </div>
                          )}
                          <span
                            className={cn(
                              feature.included
                                ? 'text-foreground'
                                : 'text-muted-foreground/70 line-through'
                            )}
                          >
                            {feature.text}
                          </span>
                          {feature.comingSoon && (
                            <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 rounded bg-brand-tint text-brand-dark border border-brand/20 ml-1">
                              Soon
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Plan CTA */}
                <div className="pt-6 mt-6 border-t border-border">
                  <Link
                    href={targetUrl}
                    className={cn(
                      buttonVariants({
                        variant: isMiddlePopular ? 'brand' : 'neo',
                        size: 'lg',
                      }),
                      'w-full font-bold justify-center gap-2 min-h-[48px] touch-manipulation'
                    )}
                  >
                    {plan.ctaText}
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Short Legal & Tax Disclaimer Note */}
        <div className="text-center space-y-1.5 text-xs text-muted-foreground font-mono max-w-3xl mx-auto">
          <p>
            No hidden fees. Cancel anytime.{' '}
            {PRICING_CONFIG.pricesIncludeGst
              ? 'Prices in INR, inclusive of GST.'
              : `Prices shown exclude ${PRICING_CONFIG.gstRatePercent}% GST; GST-inclusive totals are displayed on each card and at checkout.`}
          </p>
          <p className="text-xs text-brand-dark font-semibold">
            When your monthly WhatsApp quota is reached, PayTrail automatically continues scheduled reminders via email.
          </p>
          <p className="text-[11px] text-muted-foreground/90">
            Meta WhatsApp Business conversation/template fees (if applicable to your connected WABA) are billed directly by Meta and not included in PayTrail&apos;s subscription price. GST tax invoices with your GSTIN are provided for Input Tax Credit (ITC).
          </p>
        </div>

        {/* Feature Comparison Table Toggle */}
        <div className="pt-6 max-w-5xl mx-auto">
          <div className="text-center">
            <button
              type="button"
              onClick={() => setShowComparison(!showComparison)}
              className={cn(
                buttonVariants({ variant: 'neo', size: 'default' }),
                'gap-2 font-mono text-xs font-bold min-h-[44px] touch-manipulation'
              )}
            >
              <span>{showComparison ? 'Hide' : 'View'} Full Feature Comparison Table</span>
              {showComparison ? (
                <ChevronUp className="size-4" />
              ) : (
                <ChevronDown className="size-4" />
              )}
            </button>
          </div>

          {showComparison && (
            <div className="mt-8 rounded-2xl border-2 border-foreground bg-card shadow-hard overflow-x-auto no-scrollbar">
              <table className="w-full min-w-[560px] sm:min-w-0 text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b-2 border-foreground bg-secondary/80 font-mono">
                    <th className="p-4 font-bold text-foreground w-2/5">Feature</th>
                    <th className="p-4 font-bold text-foreground text-center w-1/5">Free (₹0)</th>
                    <th className="p-4 font-bold text-brand-dark text-center w-1/5 bg-brand-tint/30">
                      {PRICING_PLANS.basic.name} ({PRICING_PLANS.basic.priceMonthlyFormatted}/mo)
                    </th>
                    <th className="p-4 font-bold text-foreground text-center w-1/5">
                      {PRICING_PLANS.pro.name} ({PRICING_PLANS.pro.priceMonthlyFormatted}/mo)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {COMPARISON_TABLE.map((category) => (
                    <Fragment key={category.category}>
                      <tr className="bg-muted/40 font-mono font-bold text-[11px] uppercase tracking-wider text-muted-foreground">
                        <td colSpan={4} className="p-3 border-t-2 border-border">
                          {category.category}
                        </td>
                      </tr>
                      {category.features.map((feature) => (
                        <tr
                          key={feature.name}
                          className="hover:bg-muted/20 transition-colors"
                        >
                          <td className="p-4 font-medium text-foreground">
                            <div>{feature.name}</div>
                            {feature.description && (
                              <div className="text-[10px] text-muted-foreground mt-0.5">
                                {feature.description}
                              </div>
                            )}
                          </td>
                          <td className="p-4 text-center font-mono">
                            {renderTableValue(feature.free)}
                          </td>
                          <td className="p-4 text-center font-mono bg-brand-tint/10 font-bold">
                            {renderTableValue(feature.basic)}
                          </td>
                          <td className="p-4 text-center font-mono">
                            {renderTableValue(feature.pro)}
                            {feature.comingSoon && (
                              <span className="block text-[9px] text-brand-dark font-mono mt-0.5">
                                Soon
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function renderTableValue(val: string | boolean) {
  if (typeof val === 'boolean') {
    return val ? (
      <span className="inline-flex size-5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700 items-center justify-center mx-auto">
        <Check className="size-3 stroke-[3]" />
      </span>
    ) : (
      <span className="inline-flex size-5 rounded-full bg-muted text-muted-foreground items-center justify-center mx-auto">
        <X className="size-3" />
      </span>
    );
  }
  return <span className="text-foreground">{val}</span>;
}

