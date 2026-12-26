import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Clock,
  CreditCard,
  Handshake,
  PlusCircle,
  Receipt,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn, formatDate, formatINR } from '@/lib/utils';
import {
  calculateDashboardKPIs,
  deriveTodayActionItems,
  type MetricDeal,
  type MetricMilestone,
  type MetricPayment,
  type MetricContact,
} from '@/lib/dashboard-metrics';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import { fetchDashboardData } from '@mobile/lib/queries';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  StatusBadge,
} from '@mobile/components/ui-helpers';
import { useAnimatedNumber } from '@mobile/components/use-animated-number';

interface DashboardPayload {
  today: string;
  deals: MetricDeal[];
  milestones: MetricMilestone[];
  payments: MetricPayment[];
  contacts: MetricContact[];
}

export function DashboardPage() {
  const { user, profile } = useAuth();
  const [data, setData] = React.useState<DashboardPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchDashboardData(supabase, user.id);
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const kpis = data
    ? calculateDashboardKPIs(data)
    : {
        totalOutstandingPaise: 0,
        totalOverduePaise: 0,
        collectedThisMonthPaise: 0,
        overdueCount: 0,
        activeDealsCount: 0,
      };
  const actions = data ? deriveTodayActionItems(data) : [];
  const brandCount = data
    ? new Set(data.deals.map((d) => d.brand_id).filter(Boolean)).size
    : 0;
  const recentDeals = data ? data.deals.slice(0, 5) : [];

  const animatedOutstanding = useAnimatedNumber(kpis.totalOutstandingPaise);
  const animatedOverdue = useAnimatedNumber(kpis.totalOverduePaise);
  const animatedCollected = useAnimatedNumber(kpis.collectedThisMonthPaise);
  const animatedBrands = useAnimatedNumber(brandCount, 420);

  if (loading && !data) return <LoadingState label="Loading your dashboard…" />;

  return (
    <div className="space-y-5">
      {/* Greeting Header */}
      <div className="flex items-start justify-between gap-3 pt-fade-up">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight truncate">
            Hi, {(profile?.full_name || 'Creator').split(' ')[0]}
          </h1>
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {profile?.business_name || user?.email}
            {profile?.handle ? ` · @${profile.handle}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Refresh dashboard"
          className="pt-press size-10 shrink-0 rounded-xl border border-border bg-card flex items-center justify-center text-muted-foreground touch-manipulation"
        >
          <RefreshCw className={cn('size-4', loading && 'animate-spin')} />
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-2.5 pt-fade-up pt-s1">
        <Link
          to="/deals/new"
          className={cn(
            buttonVariants({ variant: 'brand', size: 'default' }),
            'pt-press w-full justify-center font-semibold gap-1.5 min-h-[46px]'
          )}
        >
          <PlusCircle className="size-4" />
          <span>New deal</span>
        </Link>
        <Link
          to="/invoices/new"
          className={cn(
            buttonVariants({ variant: 'neo', size: 'default' }),
            'pt-press w-full justify-center font-semibold gap-1.5 min-h-[46px]'
          )}
        >
          <Receipt className="size-4" />
          <span>New invoice</span>
        </Link>
      </div>

      {/* 2x2 Fintech KPI Grid */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4 gap-2 pt-fade-up pt-s2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Outstanding</span>
            <Clock className="size-3.5" />
          </div>
          <p className="font-display text-xl font-bold tabular-nums tracking-tight truncate">
            {formatINR(animatedOutstanding)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {kpis.activeDealsCount} active deal{kpis.activeDealsCount === 1 ? '' : 's'}
          </p>
        </Card>

        <Card
          className={cn(
            'p-4 gap-2 pt-fade-up pt-s3',
            kpis.overdueCount > 0 && 'border-red-500/40 bg-red-500/[0.04]'
          )}
        >
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Overdue</span>
            <AlertCircle
              className={cn('size-3.5', kpis.overdueCount > 0 && 'text-red-500')}
            />
          </div>
          <p
            className={cn(
              'font-display text-xl font-bold tabular-nums tracking-tight truncate',
              kpis.overdueCount > 0 && 'text-red-600 dark:text-red-400'
            )}
          >
            {formatINR(animatedOverdue)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {kpis.overdueCount} past due
          </p>
        </Card>

        <Card className="p-4 gap-2 pt-fade-up pt-s4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Collected</span>
            <CreditCard className="size-3.5 text-emerald-500" />
          </div>
          <p className="font-display text-xl font-bold tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400 truncate">
            {formatINR(animatedCollected)}
          </p>
          <p className="text-[11px] text-muted-foreground">This month</p>
        </Card>

        <Card className="p-4 gap-2 pt-fade-up pt-s5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Brands</span>
            <Building2 className="size-3.5" />
          </div>
          <p className="font-display text-xl font-bold tabular-nums tracking-tight">
            {animatedBrands}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {data?.deals.length || 0} total deal{(data?.deals.length || 0) === 1 ? '' : 's'}
          </p>
        </Card>
      </div>

      {/* Today: Action Required */}
      <section className="space-y-2.5 pt-fade-up pt-s5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="size-4 text-brand" />
            <h2 className="font-display text-base font-bold">Action required</h2>
            {actions.length > 0 && (
              <Badge variant="brand" className="text-[10px] px-1.5 py-0">
                {actions.length}
              </Badge>
            )}
          </div>
        </div>

        {actions.length === 0 ? (
          <Card variant="flat" className="p-4 text-xs text-muted-foreground">
            You&apos;re all caught up — no overdue or disputed milestones today.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {actions.slice(0, 5).map((item) => (
              <Link key={item.id} to={item.actionUrl} className="block">
                <Card
                  className={cn(
                    'p-4 gap-1.5 active:scale-[0.99] transition-transform',
                    item.type === 'overdue' && 'border-red-500/35',
                    item.type === 'disputed' && 'border-red-500/50 bg-red-500/[0.04]'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {item.brandName} · {item.campaignName}
                      </p>
                    </div>
                    {item.amountPaise ? (
                      <span className="font-display text-sm font-bold tabular-nums shrink-0">
                        {formatINR(item.amountPaise)}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-muted-foreground line-clamp-1">
                      {item.description}
                    </span>
                    <span className="text-[11px] font-semibold text-brand shrink-0 ml-2 inline-flex items-center gap-0.5">
                      {item.actionLabel}
                      <ArrowRight className="size-3" />
                    </span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recent Deals */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold">Recent deals</h2>
          <Link
            to="/deals"
            className="text-xs font-semibold text-brand-dark dark:text-brand inline-flex items-center gap-1"
          >
            View all
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {recentDeals.length === 0 ? (
          <EmptyState
            icon={Handshake}
            title="No deals yet"
            description="Log your first brand sponsorship deal to start tracking milestones and payments."
            action={
              <Link
                to="/deals/new"
                className={cn(buttonVariants({ variant: 'brand', size: 'sm' }))}
              >
                Add first deal
              </Link>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {recentDeals.map((deal) => (
              <Link key={deal.id} to={`/deals/${deal.id}`} className="block">
                <Card className="p-4 gap-2 active:scale-[0.99] transition-transform">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{deal.campaign_name}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {deal.brands?.name || 'Brand'} · {formatDate(deal.deal_date)}
                      </p>
                    </div>
                    <p className="font-display text-sm font-bold tabular-nums shrink-0">
                      {formatINR(deal.total_amount_paise)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <StatusBadge status={deal.status} />
                    <span className="text-[11px] text-muted-foreground">
                      Net {deal.payment_terms_days} days
                    </span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
