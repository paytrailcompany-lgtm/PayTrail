import Link from 'next/link';
import { Lock, Sparkles, Check, ArrowRight } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PRICING_PLANS, type NormalizedPlanId } from '@/lib/plans';

interface UpgradeGateCardProps {
  toolTitle: string;
  toolDescription: string;
  requiredPlan: NormalizedPlanId;
  benefits: string[];
}

export function UpgradeGateCard({
  toolTitle,
  toolDescription,
  requiredPlan,
  benefits,
}: UpgradeGateCardProps) {
  const planConfig = PRICING_PLANS[requiredPlan];
  const planLabel = planConfig.name;
  const priceLabel = `${planConfig.priceMonthlyFormatted}/mo`;

  return (
    <Card className="max-w-2xl mx-auto border-2 border-foreground shadow-hard bg-card my-8 overflow-hidden">
      <div className="bg-brand-tint/40 border-b border-brand/20 p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-lg bg-brand text-brand-foreground flex items-center justify-center">
            <Lock className="size-4" />
          </div>
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-brand-dark">
              {planLabel} Tier Feature
            </span>
            <p className="text-sm font-bold text-foreground">{toolTitle}</p>
          </div>
        </div>
        <span className="text-xs font-mono font-bold bg-white dark:bg-zinc-900 border border-foreground/20 px-2.5 py-1 rounded-md text-foreground">
          {priceLabel}
        </span>
      </div>

      <CardHeader className="pt-6">
        <CardTitle className="text-xl font-bold font-display text-foreground">
          Unlock {toolTitle} with PayTrail {planLabel}
        </CardTitle>
        <CardDescription className="text-xs text-muted-foreground leading-relaxed">
          {toolDescription}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="space-y-2.5 rounded-xl bg-secondary/50 p-4 border border-border">
          <p className="text-xs font-bold text-foreground uppercase tracking-wider font-mono">
            Included in PayTrail {planLabel}:
          </p>
          <ul className="space-y-2">
            {benefits.map((benefit, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs text-foreground/90">
                <Check className="size-3.5 text-brand shrink-0 mt-0.5" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <p className="text-[11px] text-muted-foreground font-mono">
            Cancel or change plans anytime. No long-term lock-in.
          </p>
          <Link
            href={`/checkout?plan=${requiredPlan}&billing=monthly`}
            className={cn(
              buttonVariants({ size: 'default' }),
              'w-full sm:w-auto bg-brand text-brand-foreground hover:bg-brand-dark font-bold text-xs gap-1.5 shadow-hard border-2 border-foreground min-h-[44px] sm:min-h-9 touch-manipulation'
            )}
          >
            <Sparkles className="size-3.5" />
            Upgrade to {planLabel}
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
