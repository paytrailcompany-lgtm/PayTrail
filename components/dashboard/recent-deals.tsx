'use client';

import * as React from 'react';
import Link from 'next/link';
import { type MetricDeal, type MetricMilestone } from '@/lib/dashboard-metrics';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatINR, formatDate, cn } from '@/lib/utils';
import { ArrowRight, Building2, Calendar, Sparkles } from 'lucide-react';

interface RecentDealsProps {
  deals: MetricDeal[];
  milestones: MetricMilestone[];
}

export function RecentDeals({ deals, milestones }: RecentDealsProps) {
  if (deals.length === 0) {
    return (
      <EmptyState
        preset="wallet"
        title="No brand deals logged yet"
        description="Log your sponsorships and deliverables to start tracking milestone payments, generating invoices, and automating follow-ups."
        action={
          <Link
            href="/deals/new"
            className={cn(
              buttonVariants({ variant: 'brand', size: 'sm' }),
              'font-semibold gap-1.5'
            )}
          >
            <Sparkles className="size-3.5" />
            <span>Create First Deal</span>
          </Link>
        }
      />
    );
  }

  // Pre-index paid amounts by deal_id
  const paidByDeal = new Map<string, number>();
  for (const m of milestones) {
    const cur = paidByDeal.get(m.deal_id) || 0;
    paidByDeal.set(m.deal_id, cur + (m.paid_amount_paise || 0));
  }

  return (
    <div className="divide-y divide-border">
      {deals.slice(0, 5).map((deal) => {
        const totalPaid = paidByDeal.get(deal.id) || 0;
        const percentPaid =
          deal.total_amount_paise > 0
            ? Math.min(100, Math.round((totalPaid / deal.total_amount_paise) * 100))
            : 0;

        return (
          <Link
            key={deal.id}
            href={`/deals/${deal.id}`}
            className="py-3.5 px-3 -mx-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl hover:bg-secondary/60 transition-colors group"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-xs text-foreground group-hover:text-brand-dark transition-colors">
                  {deal.campaign_name}
                </span>
                <StatusBadge status={deal.status} />
              </div>

              <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1 font-semibold text-foreground/80">
                  <Building2 className="size-3 text-muted-foreground" />
                  {deal.brands?.name || 'Brand'}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Calendar className="size-3 text-muted-foreground" />
                  {formatDate(deal.deal_date)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-6 text-right">
              <div>
                <span className="text-xs font-bold font-mono text-foreground block">
                  {formatINR(deal.total_amount_paise)}
                </span>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {percentPaid}% collected ({formatINR(totalPaid)})
                </span>
              </div>

              <div className="size-7 rounded-lg border border-border flex items-center justify-center text-muted-foreground group-hover:text-foreground group-hover:border-foreground group-hover:translate-x-0.5 transition-all">
                <ArrowRight className="size-3.5" />
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
