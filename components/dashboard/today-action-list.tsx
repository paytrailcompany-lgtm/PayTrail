'use client';

import * as React from 'react';
import Link from 'next/link';
import { type TodayActionItem } from '@/lib/dashboard-metrics';
import { formatINR } from '@/lib/utils';
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  ArrowRight,
  CheckCircle2,
  UserX,
  Sparkles,
} from 'lucide-react';

interface TodayActionListProps {
  items: TodayActionItem[];
}

export function TodayActionList({ items }: TodayActionListProps) {
  if (items.length === 0) {
    return (
      <div className="p-8 text-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-2xs space-y-3">
        <div className="size-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center border border-emerald-200 dark:border-emerald-900">
          <CheckCircle2 className="size-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            All clear for today
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            You have zero overdue milestones, no disputes, and all active brand sponsors have dedicated finance contacts.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/deals/new"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 transition-colors shadow-2xs"
          >
            <Sparkles className="size-3" />
            <span>Log New Brand Deal</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        let badgeColor = 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300';
        let Icon = Clock;

        if (item.type === 'disputed') {
          badgeColor = 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-400 dark:border-orange-800';
          Icon = AlertTriangle;
        } else if (item.type === 'overdue') {
          badgeColor = 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-400 dark:border-red-800';
          Icon = AlertCircle;
        } else if (item.type === 'due_today') {
          badgeColor = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-800';
          Icon = Clock;
        } else if (item.type === 'missing_finance_contact') {
          badgeColor = 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700';
          Icon = UserX;
        }

        return (
          <div
            key={item.id}
            className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all hover:border-zinc-300 dark:hover:border-zinc-700"
          >
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 size-7 rounded-md border flex items-center justify-center shrink-0 ${badgeColor}`}
              >
                <Icon className="size-4" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    {item.brandName}
                  </span>
                  <span className="text-[11px] text-zinc-400">•</span>
                  <span className="text-xs text-zinc-600 dark:text-zinc-300">
                    {item.campaignName}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border ${badgeColor}`}
                  >
                    {item.type.replace(/_/g, ' ')}
                  </span>
                </div>

                <p className="text-xs text-zinc-500 leading-relaxed">{item.description}</p>

                {item.amountPaise !== undefined && (
                  <div className="text-xs font-mono font-semibold text-zinc-800 dark:text-zinc-200 pt-0.5">
                    Amount at stake: {formatINR(item.amountPaise)}
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 flex items-center gap-2 self-end sm:self-center">
              <Link
                href={item.actionUrl}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors shadow-2xs"
              >
                <span>{item.actionLabel}</span>
                <ArrowRight className="size-3" />
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
