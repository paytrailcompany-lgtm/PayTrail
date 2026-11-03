import * as React from 'react';
import { cn } from '@/lib/utils';
import type { DealStatus, MilestoneStatus, InvoiceStatus } from '@/lib/types/database';

export type DisplayStatus =
  | DealStatus
  | MilestoneStatus
  | InvoiceStatus
  | 'draft'
  | 'sent'
  | 'pending'
  | 'partially_paid'
  | 'overdue'
  | 'paid'
  | 'disputed'
  | 'cancelled';

interface StatusConfig {
  label: string;
  className: string;
  dotClassName: string;
}

const statusMap: Record<string, StatusConfig> = {
  draft: {
    label: 'Draft',
    className: 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    dotClassName: 'bg-zinc-400 dark:bg-zinc-500',
  },
  sent: {
    label: 'Sent',
    className: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900',
    dotClassName: 'bg-blue-500',
  },
  pending: {
    label: 'Pending',
    className: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900',
    dotClassName: 'bg-amber-500',
  },
  partially_paid: {
    label: 'Partially Paid',
    className: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-900',
    dotClassName: 'bg-teal-500',
  },
  overdue: {
    label: 'Overdue',
    className: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900',
    dotClassName: 'bg-red-500',
  },
  paid: {
    label: 'Paid',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900',
    dotClassName: 'bg-emerald-500',
  },
  disputed: {
    label: 'Disputed',
    className: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-900',
    dotClassName: 'bg-orange-500',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700',
    dotClassName: 'bg-zinc-400',
  },
};

interface StatusBadgeProps {
  status: DisplayStatus | string;
  showDot?: boolean;
  className?: string;
}

export function StatusBadge({ status, showDot = true, className }: StatusBadgeProps) {
  const normalizedKey = status?.toLowerCase().replace('-', '_');
  const config = statusMap[normalizedKey] || {
    label: status.replace(/_/g, ' '),
    className: 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300',
    dotClassName: 'bg-zinc-400',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border transition-colors',
        config.className,
        className
      )}
    >
      {showDot && (
        <span
          className={cn('size-1.5 rounded-full shrink-0', config.dotClassName)}
          aria-hidden="true"
        />
      )}
      <span>{config.label}</span>
    </span>
  );
}

