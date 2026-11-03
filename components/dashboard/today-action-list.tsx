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
    <div className="space-y-3">
      {items.map((item) => {
        let badgeColor = 'bg-secondary text-secondary-foreground border-border';
        let Icon = Clock;

        if (item.type === 'disputed') {
          badgeColor = 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300';
          Icon = AlertTriangle;
        } else if (item.type === 'overdue') {
          badgeColor = 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300';
          Icon = AlertCircle;
        } else if (item.type === 'due_today') {
          badgeColor = 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300';
          Icon = Clock;
        } else if (item.type === 'missing_finance_contact') {
          badgeColor = 'bg-muted text-muted-foreground border-border';
          Icon = UserX;
        }

        return (
          <div
            key={item.id}
            className="p-4 rounded-xl border-2 border-border/80 bg-card shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all hover:border-foreground/30"
          >
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 size-8 rounded-lg border flex items-center justify-center shrink-0 ${badgeColor}`}
              >
                <Icon className="size-4" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold font-display text-foreground">
                    {item.brandName}
                  </span>
                  <span className="text-[11px] text-muted-foreground">•</span>
                  <span className="text-xs text-foreground/80 font-medium">
                    {item.campaignName}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${badgeColor}`}
                  >
                    {item.type.replace(/_/g, ' ')}
                  </span>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>

                {item.amountPaise !== undefined && (
                  <div className="text-xs font-mono font-bold text-foreground pt-0.5">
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
                  'text-xs font-semibold gap-1'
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
