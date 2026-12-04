'use client';

import * as React from 'react';
import Link from 'next/link';
import { type TodayActionItem } from '@/lib/dashboard-metrics';
import { formatINR, cn } from '@/lib/utils';
import { EmptyState } from '@/components/ui/empty-state';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  ArrowRight,
  UserX,
  Sparkles,
} from 'lucide-react';

interface TodayActionListProps {
  items: TodayActionItem[];
}

export function TodayActionList({ items }: TodayActionListProps) {
  if (items.length === 0) {
    return (
      <EmptyState
        card
        preset="invoice"
        title="All clear for today — your money is safe"
        description="Zero overdue milestones, no pending disputes, and every active sponsor has a designated finance contact."
        action={
          <Link
            href="/deals/new"
            className={cn(
              buttonVariants({ variant: 'brand', size: 'sm' }),
              'font-semibold gap-1.5'
            )}
          >
            <Sparkles className="size-3.5" />
            <span>Log New Brand Deal</span>
          </Link>
        }
        secondaryAction={
          <Link
            href="/invoices"
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' })
            )}
          >
            <span>View All Invoices</span>
          </Link>
        }
      />
    );
  }

  return (
    <div className="rounded-2xl border border-border/80 bg-card shadow-xs divide-y divide-border/70 overflow-hidden">
      {items.map((item) => {
        let badgeColor = 'bg-secondary text-secondary-foreground border-border';
        let Icon = Clock;

        if (item.type === 'disputed') {
          badgeColor = 'bg-orange-500/10 text-orange-700 border-orange-500/20 dark:text-orange-300';
          Icon = AlertTriangle;
        } else if (item.type === 'overdue') {
          badgeColor = 'bg-red-500/10 text-red-700 border-red-500/20 dark:text-red-300';
          Icon = AlertCircle;
        } else if (item.type === 'due_today') {
          badgeColor = 'bg-amber-500/10 text-amber-800 border-amber-500/20 dark:text-amber-300';
          Icon = Clock;
        } else if (item.type === 'missing_finance_contact') {
          badgeColor = 'bg-muted text-muted-foreground border-border';
          Icon = UserX;
        }

        return (
          <div
            key={item.id}
            className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-secondary/40 transition-colors"
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`mt-0.5 size-8 rounded-full border flex items-center justify-center shrink-0 ${badgeColor}`}
              >
                <Icon className="size-4" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-foreground">
                    {item.brandName}
                  </span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs text-foreground/80 font-medium">
                    {item.campaignName}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium capitalize border ${badgeColor}`}
                  >
                    {item.type.replace(/_/g, ' ')}
                  </span>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>

                {item.amountPaise !== undefined && (
                  <div className="text-xs font-semibold tabular-nums text-foreground pt-0.5">
                    Amount: {formatINR(item.amountPaise)}
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 flex items-center gap-2">
              <Link
                href={item.actionUrl}
                className={cn(
                  buttonVariants({ variant: 'neo', size: 'sm' }),
                  'rounded-full px-4 text-xs font-semibold gap-1.5'
                )}
              >
                <span>Take action</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
