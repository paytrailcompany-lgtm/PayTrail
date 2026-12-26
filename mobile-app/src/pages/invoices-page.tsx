import * as React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Receipt, Search } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn, formatDate, formatINR } from '@/lib/utils';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import { fetchInvoices, type InvoiceWithRelations } from '@mobile/lib/queries';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  StatusBadge,
} from '@mobile/components/ui-helpers';

type InvFilter = 'all' | 'draft' | 'sent' | 'paid' | 'overdue';

const FILTERS: Array<{ id: InvFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Draft' },
  { id: 'sent', label: 'Sent' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'paid', label: 'Paid' },
];

export function InvoicesPage() {
  const { user } = useAuth();
  const [invoices, setInvoices] = React.useState<InvoiceWithRelations[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<InvFilter>('all');
  const [query, setQuery] = React.useState('');

  const load = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setLoading(true);
    setError(null);
    try {
      setInvoices(await fetchInvoices(supabase, user.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load invoices.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (filter !== 'all' && inv.status !== filter) return false;
      if (!q) return true;
      return (
        inv.invoice_number.toLowerCase().includes(q) ||
        (inv.deals?.campaign_name || '').toLowerCase().includes(q) ||
        (inv.deals?.brands?.name || '').toLowerCase().includes(q)
      );
    });
  }, [filter, invoices, query]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Invoices</h1>
        <Link
          to="/invoices/new"
          className={cn(
            buttonVariants({ variant: 'brand', size: 'sm' }),
            'gap-1.5 font-semibold min-h-[40px]'
          )}
        >
          <Plus className="size-4" />
          New invoice
        </Link>
      </div>

      <div className="relative">
        <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          placeholder="Search invoice number or brand…"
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
        <LoadingState label="Loading invoices…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={invoices.length === 0 ? 'No invoices yet' : 'No matching invoices'}
          description="Generate GST invoices or Bills of Supply with instant scannable UPI QR codes."
          action={
            invoices.length === 0 ? (
              <Link to="/invoices/new" className={cn(buttonVariants({ variant: 'brand', size: 'sm' }))}>
                Create invoice
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((inv) => (
            <Link key={inv.id} to={`/invoices/${inv.id}`} className="block">
              <Card className="p-4 gap-2 active:scale-[0.99] transition-transform">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm font-mono">{inv.invoice_number}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {inv.deals?.brands?.name || 'Brand'} · {inv.deals?.campaign_name || 'Deal'}
                    </p>
                  </div>
                  <p className="font-display text-sm font-bold tabular-nums shrink-0">
                    {formatINR(inv.total_paise)}
                  </p>
                </div>
                <div className="flex items-center justify-between">
                  <StatusBadge status={inv.status} />
                  <span className="text-[11px] text-muted-foreground">
                    Due {formatDate(inv.due_date)}
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
