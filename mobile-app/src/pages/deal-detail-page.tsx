import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  Loader2,
  Receipt,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn, formatDate, formatINR, rupeesToPaise } from '@/lib/utils';
import { getTodayDateString } from '@/lib/status-derivation';
import type { PaymentMethod } from '@/lib/types/database';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import {
  fetchDealDetail,
  recordMilestonePayment,
  type DealWithRelations,
  type InvoiceRow,
  type MilestoneRow,
  type PaymentRow,
} from '@mobile/lib/queries';
import {
  BackHeader,
  ErrorBanner,
  Field,
  LoadingState,
  StatusBadge,
  SuccessBanner,
} from '@mobile/components/ui-helpers';

const METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'neft', label: 'NEFT' },
  { value: 'imps', label: 'IMPS' },
  { value: 'rtgs', label: 'RTGS' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

export function DealDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [deal, setDeal] = React.useState<DealWithRelations | null>(null);
  const [payments, setPayments] = React.useState<PaymentRow[]>([]);
  const [invoices, setInvoices] = React.useState<InvoiceRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [payingMilestone, setPayingMilestone] = React.useState<MilestoneRow | null>(null);
  const [payAmount, setPayAmount] = React.useState('');
  const [payDate, setPayDate] = React.useState(getTodayDateString());
  const [payMethod, setPayMethod] = React.useState<PaymentMethod>('upi');
  const [payRef, setPayRef] = React.useState('');
  const [submittingPay, setSubmittingPay] = React.useState(false);

  const load = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user || !id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDealDetail(supabase, user.id, id);
      setDeal(res.deal);
      setPayments(res.payments);
      setInvoices(res.invoices);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load deal.');
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const openPayment = (m: MilestoneRow) => {
    const remaining = Math.max(0, m.amount_paise - (m.paid_amount_paise || 0));
    setPayingMilestone(m);
    setPayAmount(String(remaining / 100));
    setPayDate(getTodayDateString());
    setPayMethod('upi');
    setPayRef('');
    setNotice(null);
    setError(null);
  };

  const handleLogPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !user || !deal || !payingMilestone) return;

    const rupees = Number(payAmount);
    if (!Number.isFinite(rupees) || rupees <= 0) {
      setError('Enter a valid payment amount.');
      return;
    }

    setSubmittingPay(true);
    setError(null);
    try {
      await recordMilestonePayment(supabase, user.id, {
        dealId: deal.id,
        milestone: payingMilestone,
        allMilestones: deal.milestones,
        amountPaise: rupeesToPaise(rupees),
        paidOn: payDate,
        method: payMethod,
        reference: payRef,
      });
      setPayingMilestone(null);
      setNotice('Payment logged and milestone status updated.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleDelete = async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user || !deal) return;
    if (!window.confirm('Delete this deal and its milestones? This cannot be undone.')) return;
    try {
      const { error: delErr } = await supabase
        .from('deals')
        .delete()
        .eq('id', deal.id)
        .eq('user_id', user.id);
      if (delErr) throw new Error(delErr.message);
      navigate('/deals', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete deal.');
    }
  };

  if (loading) return <LoadingState label="Loading deal…" />;
  if (!deal) {
    return (
      <div className="space-y-4">
        <BackHeader title="Deal" fallbackTo="/deals" />
        <ErrorBanner message={error || 'Deal not found.'} />
      </div>
    );
  }

  const paidTotal = deal.milestones.reduce((s, m) => s + (m.paid_amount_paise || 0), 0);
  const remainingTotal = Math.max(0, deal.total_amount_paise - paidTotal);
  const pct =
    deal.total_amount_paise > 0
      ? Math.min(100, Math.round((paidTotal / deal.total_amount_paise) * 100))
      : 0;

  return (
    <div className="space-y-4">
      <BackHeader
        title={deal.campaign_name}
        subtitle={deal.brands?.name || 'Brand'}
        fallbackTo="/deals"
        right={
          <Link
            to={`/deals/${deal.id}/edit`}
            aria-label="Edit deal"
            className="size-10 rounded-xl border border-border bg-card flex items-center justify-center"
          >
            <Edit3 className="size-4" />
          </Link>
        }
      />

      {error && <ErrorBanner message={error} />}
      {notice && <SuccessBanner message={notice} />}

      {/* Summary Card */}
      <Card variant="neo" className="p-5 gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-muted-foreground">Total deal value</p>
            <p className="font-display text-2xl font-bold tabular-nums">
              {formatINR(deal.total_amount_paise)}
            </p>
          </div>
          <StatusBadge status={deal.status} />
        </div>

        <div className="space-y-1.5">
          <div className="h-2 rounded-full bg-secondary overflow-hidden">
            <div className="h-full bg-brand rounded-full transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Collected: {formatINR(paidTotal)}</span>
            <span>Due: {formatINR(remainingTotal)}</span>
          </div>
        </div>

        <div className="text-xs text-muted-foreground pt-2 border-t border-border/80 space-y-1">
          <p className="text-foreground font-medium">Deliverables</p>
          <p className="leading-relaxed">{deal.deliverables}</p>
          <p className="pt-1">
            Deal date: {formatDate(deal.deal_date)} · Terms: Net {deal.payment_terms_days} days
          </p>
        </div>

        <div className="flex gap-2 pt-1">
          <Link
            to={`/invoices/new?dealId=${deal.id}`}
            className={cn(buttonVariants({ variant: 'brand', size: 'sm' }), 'flex-1 justify-center gap-1.5')}
          >
            <Receipt className="size-4" />
            Create invoice
          </Link>
          <Button type="button" variant="outline" size="sm" onClick={handleDelete} aria-label="Delete deal">
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </div>
      </Card>

      {/* Milestones */}
      <section className="space-y-2.5">
        <h2 className="font-display text-base font-bold">Milestones</h2>
        <div className="space-y-2.5">
          {deal.milestones.map((m) => {
            const label =
              m.label === 'custom' ? m.custom_label || 'Milestone' : m.label.replace(/_/g, ' ');
            const remaining = Math.max(0, m.amount_paise - (m.paid_amount_paise || 0));
            const isPaid = m.status === 'paid' || remaining === 0;
            return (
              <Card key={m.id} className="p-4 gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm capitalize truncate">{label}</p>
                    <p className="text-xs text-muted-foreground">Due {formatDate(m.due_date)}</p>
                  </div>
                  <p className="font-display text-sm font-bold tabular-nums shrink-0">
                    {formatINR(m.amount_paise)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={m.status} />
                  {isPaid ? (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                      <CheckCircle2 className="size-3.5" />
                      Settled
                    </span>
                  ) : (
                    <Button type="button" variant="neo" size="xs" onClick={() => openPayment(m)}>
                      <Wallet className="size-3.5" />
                      Log payment ({formatINR(remaining)})
                    </Button>
                  )}
                </div>

                {payingMilestone?.id === m.id && (
                  <form
                    onSubmit={handleLogPayment}
                    className="pt-3 mt-1 border-t border-border space-y-3"
                  >
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field label="Amount (₹)" required>
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          required
                        />
                      </Field>
                      <Field label="Date" required>
                        <Input
                          type="date"
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          required
                        />
                      </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Field label="Method">
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                          className="h-11 min-h-[44px] w-full rounded-lg border border-input bg-card px-2.5 text-sm outline-none"
                        >
                          {METHODS.map((mt) => (
                            <option key={mt.value} value={mt.value}>
                              {mt.label}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="UTR / Ref">
                        <Input
                          value={payRef}
                          onChange={(e) => setPayRef(e.target.value)}
                          placeholder="Optional"
                        />
                      </Field>
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" variant="brand" size="sm" className="flex-1" disabled={submittingPay}>
                        {submittingPay ? <Loader2 className="size-3.5 animate-spin" /> : null}
                        Save payment
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setPayingMilestone(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                )}
              </Card>
            );
          })}
        </div>
      </section>

      {/* Linked Invoices */}
      {invoices.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="font-display text-base font-bold">Invoices</h2>
          {invoices.map((inv) => (
            <Link key={inv.id} to={`/invoices/${inv.id}`} className="block">
              <Card className="p-4 flex-row items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm">{inv.invoice_number}</p>
                  <p className="text-xs text-muted-foreground">Due {formatDate(inv.due_date)}</p>
                </div>
                <div className="text-right space-y-1">
                  <p className="font-display text-sm font-bold tabular-nums">
                    {formatINR(inv.total_paise)}
                  </p>
                  <StatusBadge status={inv.status} />
                </div>
              </Card>
            </Link>
          ))}
        </section>
      )}

      {/* Payment History */}
      {payments.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="font-display text-base font-bold">Payment history</h2>
          {payments.map((p) => (
            <Card key={p.id} className="p-3.5 flex-row items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  + {formatINR(p.amount_paise)}
                </p>
                <p className="text-[11px] text-muted-foreground uppercase">
                  {p.method.replace(/_/g, ' ')} · {formatDate(p.paid_on)}
                  {p.reference ? ` · ${p.reference}` : ''}
                </p>
              </div>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
}
