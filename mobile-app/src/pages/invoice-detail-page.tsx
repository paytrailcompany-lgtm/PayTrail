import * as React from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Send, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { amountInWordsINR, formatDate, formatINR } from '@/lib/utils';
import {
  generateUpiPaymentUrl,
  generateUpiQrCodeDataUrl,
  getInvoiceDocumentType,
} from '@/lib/invoice-math';
import type { InvoiceLineItem } from '@/lib/types/database';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import { updateInvoiceStatus, type InvoiceWithRelations } from '@mobile/lib/queries';
import {
  BackHeader,
  ErrorBanner,
  LoadingState,
  StatusBadge,
  SuccessBanner,
} from '@mobile/components/ui-helpers';

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();
  const [invoice, setInvoice] = React.useState<InvoiceWithRelations | null>(null);
  const [qrUrl, setQrUrl] = React.useState<string | null>(null);
  const [upiUrl, setUpiUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user || !id) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchErr } = await supabase
        .from('invoices')
        .select(
          `
          *,
          deals (
            id, campaign_name, brand_id,
            brands ( id, name, category )
          )
        `
        )
        .eq('id', id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (fetchErr) throw new Error(fetchErr.message);
      if (!data) throw new Error('Invoice not found.');

      const inv = data as unknown as InvoiceWithRelations;
      setInvoice(inv);

      if (profile?.upi_id && profile.upi_id.trim()) {
        const tdsPaise =
          inv.tds_rate > 0 ? Math.round((inv.subtotal_paise * inv.tds_rate) / 100) : 0;
        const payablePaise = Math.max(0, inv.total_paise - tdsPaise);
        const intent = generateUpiPaymentUrl({
          upiId: profile.upi_id,
          payeeName: profile.business_name || profile.full_name || 'Creator',
          amountPaise: payablePaise,
          invoiceNumber: inv.invoice_number,
        });
        setUpiUrl(intent);
        const qr = await generateUpiQrCodeDataUrl(intent);
        setQrUrl(qr);
      } else {
        setUpiUrl(null);
        setQrUrl(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load invoice.');
    } finally {
      setLoading(false);
    }
  }, [id, profile?.business_name, profile?.full_name, profile?.upi_id, user]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const setStatus = async (status: 'sent' | 'paid') => {
    const supabase = getSupabaseClient();
    if (!supabase || !user || !invoice) return;
    setError(null);
    setNotice(null);
    try {
      await updateInvoiceStatus(supabase, user.id, invoice.id, status);
      setInvoice({ ...invoice, status });
      setNotice(`Invoice marked as ${status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update invoice status.');
    }
  };

  if (loading) return <LoadingState label="Loading invoice…" />;
  if (!invoice) {
    return (
      <div className="space-y-4">
        <BackHeader title="Invoice" fallbackTo="/invoices" />
        <ErrorBanner message={error || 'Invoice not found.'} />
      </div>
    );
  }

  const lineItems = Array.isArray(invoice.line_items)
    ? (invoice.line_items as unknown as InvoiceLineItem[])
    : [];
  const docType = getInvoiceDocumentType({
    creatorGstin: profile?.gstin || null,
    gstRate: invoice.gst_rate,
  });
  const tdsPaise =
    invoice.tds_rate > 0 ? Math.round((invoice.subtotal_paise * invoice.tds_rate) / 100) : 0;
  const expectedPayout = Math.max(0, invoice.total_paise - tdsPaise);

  const shareMessage = encodeURIComponent(
    `Hi ${invoice.deals?.brands?.name || 'Team'}, please find Invoice ${invoice.invoice_number} for ${invoice.deals?.campaign_name || 'our campaign'}. Total: ${formatINR(invoice.total_paise, true)} (due ${formatDate(invoice.due_date)}).`
  );

  return (
    <div className="space-y-4">
      <BackHeader
        title={invoice.invoice_number}
        subtitle={docType.label}
        fallbackTo="/invoices"
      />

      {error && <ErrorBanner message={error} />}
      {notice && <SuccessBanner message={notice} />}

      <Card variant="neo" className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">
              {docType.label}
            </p>
            <p className="font-display text-2xl font-bold tabular-nums mt-0.5">
              {formatINR(invoice.total_paise, true)}
            </p>
            <p className="text-[11px] text-muted-foreground">{amountInWordsINR(invoice.total_paise)}</p>
          </div>
          <StatusBadge status={invoice.status} />
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs pt-3 border-t border-border/80">
          <div>
            <p className="text-muted-foreground">Billed to</p>
            <p className="font-semibold">{invoice.deals?.brands?.name || 'Brand'}</p>
            <p className="text-muted-foreground">{invoice.deals?.campaign_name}</p>
          </div>
          <div className="text-right">
            <p className="text-muted-foreground">Issued: {formatDate(invoice.issue_date)}</p>
            <p className="font-semibold">Due: {formatDate(invoice.due_date)}</p>
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-border/80">
          {lineItems.map((li, idx) => (
            <div key={idx} className="flex justify-between gap-3 text-xs">
              <div className="min-w-0">
                <p className="font-medium truncate">{li.description}</p>
                <p className="text-muted-foreground">
                  {li.quantity} × {formatINR(li.unit_price_paise, true)}
                </p>
              </div>
              <span className="font-semibold tabular-nums shrink-0">
                {formatINR(li.amount_paise, true)}
              </span>
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-xl bg-secondary/50 border border-border text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="tabular-nums">{formatINR(invoice.subtotal_paise, true)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">GST ({invoice.gst_rate}%)</span>
            <span className="tabular-nums">{formatINR(invoice.tax_paise, true)}</span>
          </div>
          <div className="flex justify-between font-bold text-sm pt-1 border-t border-border">
            <span>Invoice total</span>
            <span className="tabular-nums">{formatINR(invoice.total_paise, true)}</span>
          </div>
          {tdsPaise > 0 && (
            <div className="flex justify-between text-muted-foreground">
              <span>Expected net ({invoice.tds_rate}% TDS deducted)</span>
              <span className="tabular-nums font-semibold text-foreground">
                {formatINR(expectedPayout, true)}
              </span>
            </div>
          )}
        </div>

        {/* Status & Share Actions */}
        <div className="grid grid-cols-2 gap-2">
          {invoice.status === 'draft' && (
            <Button type="button" variant="neo" size="sm" onClick={() => void setStatus('sent')}>
              <Send className="size-3.5" />
              Mark sent
            </Button>
          )}
          {invoice.status !== 'paid' && (
            <Button type="button" variant="brand" size="sm" onClick={() => void setStatus('paid')}>
              <CheckCircle2 className="size-3.5" />
              Mark paid
            </Button>
          )}
          <a
            href={`https://wa.me/?text=${shareMessage}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] rounded-lg border border-border bg-card text-xs font-semibold"
          >
            <Share2 className="size-3.5" />
            WhatsApp
          </a>
        </div>
      </Card>

      {/* Scannable UPI QR Code */}
      <Card className="p-5 items-center text-center gap-3">
        <p className="font-display text-sm font-bold">Pay via UPI</p>
        {qrUrl && upiUrl ? (
          <>
            <div className="p-3 bg-white rounded-2xl border border-border inline-block">
              <img src={qrUrl} alt={`UPI QR for ${invoice.invoice_number}`} className="size-48" />
            </div>
            <p className="text-xs text-muted-foreground font-mono break-all">{profile?.upi_id}</p>
            <a
              href={upiUrl}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-xl bg-brand text-brand-foreground text-xs font-bold"
            >
              <ExternalLink className="size-3.5" />
              Open UPI app ({formatINR(expectedPayout, true)})
            </a>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            Add your UPI ID in Settings to generate scannable QR codes on invoices.
          </p>
        )}
      </Card>
    </div>
  );
}
