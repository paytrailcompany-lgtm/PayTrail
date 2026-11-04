import Link from 'next/link';
import { Sparkles, ArrowUpRight } from 'lucide-react';

interface QuotaCounterBadgeProps {
  featureName: string;
  used: number;
  limit: number;
  remaining: number;
}

export function QuotaCounterBadge({
  featureName,
  used,
  limit,
  remaining,
}: QuotaCounterBadgeProps) {
  const isExhausted = remaining <= 0;
  const isLow = remaining > 0 && remaining <= 3;

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono transition-all ${
        isExhausted
          ? 'bg-red-50 text-red-900 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900'
          : isLow
          ? 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
          : 'bg-secondary/60 text-foreground/80 border-border'
      }`}
    >
      <Sparkles className="size-3 text-brand" />
      <span>
        <strong className="font-bold text-foreground">
          {remaining} of {limit}
        </strong>{' '}
        {featureName} left this month
      </span>

      {isExhausted && (
        <Link
          href="/#pricing"
          className="inline-flex items-center gap-0.5 text-[11px] font-bold text-brand hover:underline underline-offset-2 ml-1"
        >
          Upgrade
          <ArrowUpRight className="size-3" />
        </Link>
      )}
    </div>
  );
}

