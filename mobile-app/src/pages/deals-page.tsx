import * as React from 'react';
import { Link } from 'react-router-dom';
import { Handshake, Plus, Search } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn, formatDate, formatINR } from '@/lib/utils';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import { fetchDeals, type DealWithRelations } from '@mobile/lib/queries';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  StatusBadge,
} from '@mobile/components/ui-helpers';

type DealFilter = 'all' | 'active' | 'overdue' | 'paid';

const FILTERS: Array<{ id: DealFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'paid', label: 'Paid' },
];

export function DealsPage() {
  const { user } = useAuth();
  const [deals, setDeals] = React.useState<DealWithRelations[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<DealFilter>('all');
  const [query, setQuery] = React.useState('');

  const load = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setLoading(true);
    setError(null);
    try {
      setDeals(await fetchDeals(supabase, user.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load deals.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return deals.filter((d) => {
      if (filter === 'active' && (d.status === 'paid' || d.status === 'overdue')) return false;
      if (filter === 'overdue' && d.status !== 'overdue') return false;
      if (filter === 'paid' && d.status !== 'paid') return false;
      if (!q) return true;
      return (
        d.campaign_name.toLowerCase().includes(q) ||
        (d.brands?.name || '').toLowerCase().includes(q)
      );
    });
  }, [deals, filter, query]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Deals</h1>
        <Link
          to="/deals/new"
          className={cn(
            buttonVariants({ variant: 'brand', size: 'sm' }),
            'gap-1.5 font-semibold min-h-[40px]'
          )}
        >
          <Plus className="size-4" />
          New deal
        </Link>
      </div>

      <div className="relative">
        <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          placeholder="Search campaign or brand…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cn(
              'shrink-0 px-3.5 min-h-[36px] rounded-full text-xs font-semibold border transition-colors touch-manipulation',
              filter === f.id
                ? 'bg-foreground text-background border-foreground'
                : 'bg-card text-muted-foreground border-border'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {loading ? (
        <LoadingState label="Loading deals…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title={deals.length === 0 ? 'No deals yet' : 'No matching deals'}
          description={
            deals.length === 0
              ? 'Create your first brand deal and split it into payment milestones.'
              : 'Try clearing your search or switching the status filter.'
          }
          action={
            deals.length === 0 ? (
              <Link to="/deals/new" className={cn(buttonVariants({ variant: 'brand', size: 'sm' }))}>
                Create deal
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((deal) => {
            const paidPaise = deal.milestones.reduce(
              (sum, m) => sum + (m.paid_amount_paise || 0),
              0
            );
            const pct =
              deal.total_amount_paise > 0
                ? Math.min(100, Math.round((paidPaise / deal.total_amount_paise) * 100))
                : 0;
            return (
              <Link key={deal.id} to={`/deals/${deal.id}`} className="block">
                <Card className="p-4 gap-2.5 active:scale-[0.99] transition-transform">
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

                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>
                        {formatINR(paidPaise)} collected ({pct}%)
                      </span>
                      <span>
                        {deal.milestones.length} milestone{deal.milestones.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <StatusBadge status={deal.status} />
                    <span className="text-[11px] text-muted-foreground">
                      Net {deal.payment_terms_days} days
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
