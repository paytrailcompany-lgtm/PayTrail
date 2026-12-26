import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<string, string> = {
  paid: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300',
  overdue: 'bg-red-500/15 text-red-700 border-red-500/30 dark:text-red-300',
  disputed: 'bg-red-500/15 text-red-700 border-red-500/30 dark:text-red-300',
  partially_paid: 'bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300',
  sent: 'bg-blue-500/15 text-blue-700 border-blue-500/30 dark:text-blue-300',
  pending: 'bg-secondary text-foreground border-border',
  draft: 'bg-secondary text-muted-foreground border-border',
  cancelled: 'bg-secondary text-muted-foreground border-border line-through',
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const key = status.toLowerCase();
  const label = key.replace(/_/g, ' ');
  return (
    <Badge
      variant="outline"
      className={cn(
        'text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 capitalize',
        STATUS_STYLES[key] || STATUS_STYLES.pending,
        className
      )}
    >
      {label}
    </Badge>
  );
}

export function BackHeader({
  title,
  subtitle,
  fallbackTo = '/dashboard',
  right,
}: {
  title: string;
  subtitle?: string;
  fallbackTo?: string;
  right?: React.ReactNode;
}) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallbackTo, { replace: true });
    }
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go back"
          className="pt-press size-10 shrink-0 rounded-xl border border-border/80 bg-card flex items-center justify-center text-foreground touch-manipulation"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="min-w-0">
          <h1 className="font-display text-lg font-bold tracking-tight truncate">{title}</h1>
          {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
        </div>
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="py-12 space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="h-24 rounded-2xl pt-shimmer" />
        <div className="h-24 rounded-2xl pt-shimmer" />
      </div>
      <div className="h-20 rounded-2xl pt-shimmer" />
      <div className="h-20 rounded-2xl pt-shimmer" />
      <div className="flex items-center justify-center gap-2 text-muted-foreground text-xs pt-2">
        <Loader2 className="size-3.5 animate-spin text-brand" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="pt-shake flex items-start justify-between gap-3 p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium"
    >
      <div className="flex items-start gap-2 min-w-0">
        <AlertCircle className="size-4 shrink-0 mt-0.5" />
        <span className="leading-relaxed">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 underline font-semibold text-xs"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="pt-fade-up flex items-start gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium"
    >
      <CheckCircle2 className="size-4 shrink-0 mt-0.5 pt-check-pop" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card variant="flat" className="items-center text-center py-10 px-6 gap-3">
      <div className="size-12 rounded-2xl bg-brand/15 text-brand flex items-center justify-center">
        <Icon className="size-6" />
      </div>
      <div className="space-y-1 max-w-xs">
        <h3 className="font-display text-base font-bold">{title}</h3>
        <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </Card>
  );
}

export function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-foreground block">
        {label}
        {required ? <span className="text-destructive ml-0.5">*</span> : null}
      </label>
      {children}
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
