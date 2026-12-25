'use client';

import * as React from 'react';
import Link from 'next/link';
import { type MetricDeal, type MetricMilestone } from '@/lib/dashboard-metrics';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { formatINR, formatDate, cn } from '@/lib/utils';
import { ArrowRight, Sparkles } from 'lucide-react';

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
              'font-semibold gap-1.5 min-h-[40px]'
            )}
          >
            <Sparkles className="size-4" />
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
    <div className="w-full overflow-x-auto -mx-2 px-2">
      <table className="w-full min-w-[640px] border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-card border-b border-border">
          <tr>
            <th className="py-3 pr-4 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
              Campaign &amp; Brand
            </th>
            <th className="py-3 px-4 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
              Status
            </th>
            <th className="py-3 px-4 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
              Deal Date
            </th>
            <th className="py-3 px-4 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground text-right">
              Amount
            </th>
            <th className="py-3 px-4 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground text-right">
              Collected
            </th>
            <th className="py-3 pl-4 text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground text-right">
              Action
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {deals.slice(0, 8).map((deal) => {
            const totalPaid = paidByDeal.get(deal.id) || 0;
            const percentPaid =
              deal.total_amount_paise > 0
                ? Math.min(100, Math.round((totalPaid / deal.total_amount_paise) * 100))
                : 0;

            return (
              <tr
                key={deal.id}
                className="group hover:bg-secondary/50 transition-colors duration-150"
              >
                <td className="py-4 pr-4">
                  <Link
                    href={`/deals/${deal.id}`}
                    className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
                  >
                    <div className="text-sm font-semibold text-foreground group-hover:text-brand transition-colors">
                      {deal.campaign_name}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {deal.brands?.name || 'Brand'}
                    </div>
                  </Link>
                </td>
                <td className="py-4 px-4">
                  <StatusBadge status={deal.status} />
                </td>
                <td className="py-4 px-4 text-sm text-muted-foreground whitespace-nowrap tabular-nums">
                  {formatDate(deal.deal_date)}
                </td>
                <td className="py-4 px-4 text-sm font-semibold text-foreground text-right whitespace-nowrap tabular-nums">
                  {formatINR(deal.total_amount_paise)}
                </td>
                <td className="py-4 px-4 text-right whitespace-nowrap">
                  <div className="text-sm font-medium text-foreground tabular-nums">
                    {percentPaid}%
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {formatINR(totalPaid)}
                  </div>
                </td>
                <td className="py-4 pl-4 text-right whitespace-nowrap">
                  <Link
                    href={`/deals/${deal.id}`}
                    aria-label={`Open ${deal.campaign_name}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-brand transition-colors"
                  >
                    <span>Open</span>
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
