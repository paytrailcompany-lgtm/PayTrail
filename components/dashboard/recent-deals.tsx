'use client';

import * as React from 'react';
import Link from 'next/link';
import { type MetricDeal, type MetricMilestone } from '@/lib/dashboard-metrics';
import { StatusBadge } from '@/components/shared/status-badge';
import { formatINR, formatDate } from '@/lib/utils';
import { ArrowRight, Building2, Calendar, FileText } from 'lucide-react';

interface RecentDealsProps {
  deals: MetricDeal[];
  milestones: MetricMilestone[];
}

export function RecentDeals({ deals, milestones }: RecentDealsProps) {
  if (deals.length === 0) {
    return (
      <div className="p-8 text-center rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 space-y-3">
        <FileText className="size-8 text-zinc-400 mx-auto" />
        <div className="space-y-1">
          <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
            No brand deals logged yet
          </p>
          <p className="text-xs text-zinc-500">
            Log your sponsorships and deliverables to start tracking payments.
          </p>
        </div>
        <Link
          href="/deals/new"
          className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100 underline underline-offset-4"
        >
          Create first deal <ArrowRight className="size-3" />
        </Link>
      </div>
    );
  }

  // Pre-index paid amounts by deal_id
  const paidByDeal = new Map<string, number>();
  for (const m of milestones) {
    const cur = paidByDeal.get(m.deal_id) || 0;
    paidByDeal.set(m.deal_id, cur + (m.paid_amount_paise || 0));
  }

  return (
    <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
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
            className="py-3.5 px-2 -mx-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors group"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-xs text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {deal.campaign_name}
                </span>
                <StatusBadge status={deal.status} />
              </div>

              <div className="flex items-center gap-3 text-[11px] text-zinc-500">
                <span className="inline-flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-300">
                  <Building2 className="size-3 text-zinc-400" />
                  {deal.brands?.name || 'Brand'}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="size-3 text-zinc-400" />
                  {formatDate(deal.deal_date)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-6 text-right">
              <div>
                <span className="text-xs font-bold font-mono text-zinc-900 dark:text-zinc-100 block">
                  {formatINR(deal.total_amount_paise)}
                </span>
                <span className="text-[10px] text-zinc-400 font-mono">
                  {percentPaid}% collected ({formatINR(totalPaid)})
                </span>
              </div>

              <div className="size-6 rounded-full flex items-center justify-center text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-100 group-hover:translate-x-0.5 transition-all">
                <ArrowRight className="size-3.5" />
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

