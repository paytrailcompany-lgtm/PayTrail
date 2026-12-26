import * as React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatINR, rupeesToPaise } from '@/lib/utils';
import {
  calculateInvoiceTotals,
  generateNextInvoiceNumber,
  getInvoiceDocumentType,
  type InvoiceLineItem,
} from '@/lib/invoice-math';
import { getTodayDateString } from '@/lib/status-derivation';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import { fetchDeals, fetchInvoices, type DealWithRelations } from '@mobile/lib/queries';
import {
  BackHeader,
  ErrorBanner,
  Field,
  LoadingState,
} from '@mobile/components/ui-helpers';

interface LineDraft {
  id: string;
  description: string;
  quantity: string;
  unitPriceRupees: string;
}

export function InvoiceFormPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const presetDealId = searchParams.get('dealId') || '';

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [deals, setDeals] = React.useState<DealWithRelations[]>([]);
  const [invoiceNumber, setInvoiceNumber] = React.useState('');

  const [dealId, setDealId] = React.useState(presetDealId);
  const [milestoneId, setMilestoneId] = React.useState('');
  const [issueDate, setIssueDate] = React.useState(getTodayDateString());
  const [dueDate, setDueDate] = React.useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().split('T')[0];
  });
  const hasGstin = Boolean(profile?.gstin && profile.gstin.trim().length > 0);
  const [gstRate, setGstRate] = React.useState(hasGstin ? '18' : '0');
  const [tdsRate, setTdsRate] = React.useState('10');
  const [items, setItems] = React.useState<LineDraft[]>([
    { id: crypto.randomUUID(), description: '', quantity: '1', unitPriceRupees: '' },
  ]);

  React.useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    let active = true;

    const load = async () => {
      try {
        const [dealList, invList] = await Promise.all([
          fetchDeals(supabase, user.id),
          fetchInvoices(supabase, user.id),
        ]);
        if (!active) return;
        setDeals(dealList);
        setInvoiceNumber(generateNextInvoiceNumber(invList.map((i) => i.invoice_number)));

        const initialDeal =
          dealList.find((d) => d.id === presetDealId) || dealList[0] || null;
        if (initialDeal) {
          setDealId(initialDeal.id);
          setItems([
            {
              id: crypto.randomUUID(),
              description: initialDeal.campaign_name,
              quantity: '1',
              unitPriceRupees: String(initialDeal.total_amount_paise / 100),
            },
          ]);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load invoice form.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [presetDealId, user]);

  const selectedDeal = deals.find((d) => d.id === dealId) || null;

  const lineItems: InvoiceLineItem[] = items.map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const pricePaise = rupeesToPaise(Math.max(0, Number(item.unitPriceRupees) || 0));
    return {
      id: item.id,
      description: item.description.trim() || 'Service',
      quantity: qty,
      unit_price_paise: pricePaise,
      amount_paise: Math.round(qty * pricePaise),
    };
  });

  const totals = calculateInvoiceTotals({
    lineItems,
    gstRate: Number(gstRate) || 0,
    tdsRate: Number(tdsRate) || 0,
    creatorGstin: profile?.gstin || null,
  });

  const docType = getInvoiceDocumentType({
    creatorGstin: profile?.gstin || null,
    gstRate: totals.gst_rate,
  });

  const updateItem = (itemId: string, patch: Partial<LineDraft>) => {
    setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it)));
  };

  const handleDealChange = (nextDealId: string) => {
    setDealId(nextDealId);
    setMilestoneId('');
    const d = deals.find((x) => x.id === nextDealId);
    if (d) {
      setItems([
        {
          id: crypto.randomUUID(),
          description: d.campaign_name,
          quantity: '1',
          unitPriceRupees: String(d.total_amount_paise / 100),
        },
      ]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setError(null);

    if (!dealId) {
      setError('Create a deal first before generating an invoice.');
      return;
    }
    if (totals.subtotal_paise <= 0) {
      setError('Add at least one line item with a positive amount.');
      return;
    }

    setSaving(true);
    try {
      const { data, error: insErr } = await supabase
        .from('invoices')
        .insert({
          deal_id: dealId,
          milestone_id: milestoneId || null,
          user_id: user.id,
          invoice_number: invoiceNumber.trim(),
          issue_date: issueDate,
          due_date: dueDate,
          line_items: lineItems.map((li) => ({
            description: li.description,
            quantity: li.quantity,
            unit_price_paise: li.unit_price_paise,
            amount_paise: li.amount_paise,
          })),
          gst_rate: totals.gst_rate,
          tds_rate: totals.tds_rate,
          subtotal_paise: totals.subtotal_paise,
          tax_paise: totals.tax_paise,
          total_paise: totals.total_paise,
          status: 'draft',
        })
        .select('id')
        .single();

      if (insErr) throw new Error(insErr.message);
      navigate(`/invoices/${data.id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create invoice.');
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Preparing invoice…" />;

  return (
    <div className="space-y-4">
      <BackHeader
        title="New invoice"
        subtitle={docType.label}
        fallbackTo="/invoices"
      />

      <Card variant="neo" className="p-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <ErrorBanner message={error} />}

          <Field label="Invoice number" required>
            <Input
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="font-mono"
              required
            />
          </Field>

          <Field label="Deal" required>
            <select
              value={dealId}
              onChange={(e) => handleDealChange(e.target.value)}
              className="h-11 min-h-[44px] w-full rounded-lg border border-input bg-card px-3 text-sm"
              required
            >
              <option value="">Select deal…</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.campaign_name} ({d.brands?.name || 'Brand'})
                </option>
              ))}
            </select>
          </Field>

          {selectedDeal && selectedDeal.milestones.length > 0 && (
            <Field label="Milestone (optional)">
              <select
                value={milestoneId}
                onChange={(e) => {
                  const mId = e.target.value;
                  setMilestoneId(mId);
                  const ms = selectedDeal.milestones.find((x) => x.id === mId);
                  if (ms) {
                    setItems([
                      {
                        id: crypto.randomUUID(),
                        description: `${selectedDeal.campaign_name} — ${ms.label.replace(/_/g, ' ')}`,
                        quantity: '1',
                        unitPriceRupees: String(ms.amount_paise / 100),
                      },
                    ]);
                    setDueDate(ms.due_date);
                  }
                }}
                className="h-11 min-h-[44px] w-full rounded-lg border border-input bg-card px-3 text-sm capitalize"
              >
                <option value="">Entire deal</option>
                {selectedDeal.milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label.replace(/_/g, ' ')} — {formatINR(m.amount_paise)}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Issue date">
              <Input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
            </Field>
            <Field label="Due date">
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Line items</span>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { id: crypto.randomUUID(), description: '', quantity: '1', unitPriceRupees: '' },
                  ])
                }
                className="text-xs font-semibold text-brand-dark dark:text-brand inline-flex items-center gap-0.5"
              >
                <Plus className="size-3.5" /> Add row
              </button>
            </div>
            {items.map((it) => (
              <div key={it.id} className="p-3 rounded-xl bg-secondary/40 border border-border space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Description"
                    value={it.description}
                    onChange={(e) => updateItem(it.id, { description: e.target.value })}
                    className="flex-1"
                  />
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                      aria-label="Remove item"
                      className="size-11 shrink-0 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    placeholder="Qty"
                    value={it.quantity}
                    onChange={(e) => updateItem(it.id, { quantity: e.target.value })}
                  />
                  <Input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="Rate (₹)"
                    value={it.unitPriceRupees}
                    onChange={(e) => updateItem(it.id, { unitPriceRupees: e.target.value })}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="GST %" hint={hasGstin ? 'IGST / CGST+SGST' : 'No GSTIN in profile'}>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                max="28"
                value={hasGstin ? gstRate : '0'}
                disabled={!hasGstin}
                onChange={(e) => setGstRate(e.target.value)}
              />
            </Field>
            <Field label="TDS %">
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                max="30"
                value={tdsRate}
                onChange={(e) => setTdsRate(e.target.value)}
              />
            </Field>
          </div>

          <div className="p-3.5 rounded-xl bg-secondary/60 border border-border space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums font-medium">{formatINR(totals.subtotal_paise, true)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">GST ({totals.gst_rate}%)</span>
              <span className="tabular-nums font-medium">{formatINR(totals.tax_paise, true)}</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-border font-bold text-sm">
              <span>Total</span>
              <span className="tabular-nums">{formatINR(totals.total_paise, true)}</span>
            </div>
            {totals.tds_paise > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Est. net payout (after {totals.tds_rate}% TDS)</span>
                <span className="tabular-nums font-semibold text-foreground">
                  {formatINR(totals.expected_payout_paise, true)}
                </span>
              </div>
            )}
          </div>

          <Button type="submit" variant="brand" size="lg" className="w-full" disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            Create {docType.isTaxInvoice ? 'tax invoice' : 'bill of supply'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
