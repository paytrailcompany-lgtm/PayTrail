'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  updateInvoiceStatusAction,
  deleteInvoiceAction,
} from '@/app/(dashboard)/invoices/actions';
import { formatINR, formatDate, amountInWordsINR } from '@/lib/utils';
import {
  calculateInvoiceTotals,
  getInvoiceDocumentType,
  type InvoiceLineItem,
} from '@/lib/invoice-math';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/shared/status-badge';
import {
  Printer,
  ArrowLeft,
  CheckCircle2,
  Send,
  Trash2,
  ShieldAlert,
  Loader2,
  Smartphone,
  Landmark,
  MessageCircle,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface InvoiceViewData {
  id: string;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  line_items: InvoiceLineItem[];
  gst_rate: number;
  tds_rate: number;
  subtotal_paise: number;
  tax_paise: number;
  total_paise: number;
  status: 'draft' | 'sent' | 'paid' | 'cancelled';
  created_at: string;
}

export interface CreatorProfileData {
  full_name: string;
  business_name: string;
  handle: string;
  pan: string | null;
  gstin: string | null;
  address: string;
  upi_id: string;
  bank_details: {
    account_number?: string;
    ifsc?: string;
    bank_name?: string;
    beneficiary_name?: string;
  } | null;
}

export interface DealDetailsData {
  id: string;
  campaign_name: string;
  payment_terms_days: number;
  brand: {
    id: string;
    name: string;
    category?: string;
    website?: string | null;
  };
  contact?: {
    id: string;
    name: string;
    role: string;
    email: string;
    phone?: string | null;
  } | null;
}

interface InvoiceViewProps {
  invoice: InvoiceViewData;
  creator: CreatorProfileData;
  deal: DealDetailsData;
  qrCodeDataUrl: string;
  upiPaymentUrl: string;
}

export function InvoiceView({
  invoice,
  creator,
  deal,
  qrCodeDataUrl,
  upiPaymentUrl,
}: InvoiceViewProps) {
  const router = useRouter();
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Print invoice handler
  const handlePrint = () => {
    window.print();
  };

  // Status transition handler
  const handleStatusChange = async (newStatus: 'draft' | 'sent' | 'paid' | 'cancelled') => {
    setIsUpdatingStatus(true);
    await updateInvoiceStatusAction(invoice.id, newStatus);
    setIsUpdatingStatus(false);
    router.refresh();
  };

  // Delete invoice handler
  const handleDelete = async () => {
    setIsDeleting(true);
    await deleteInvoiceAction(invoice.id);
    setIsDeleting(false);
    setDeleteDialogOpen(false);
    router.push('/invoices');
  };

  const docType = getInvoiceDocumentType({
    creatorGstin: creator.gstin,
    gstRate: invoice.gst_rate,
  });

  const totals = calculateInvoiceTotals({
    lineItems: invoice.line_items,
    gstRate: invoice.gst_rate,
    tdsRate: invoice.tds_rate,
    isIntraState: false, // Default inter-state or single IGST
    creatorGstin: creator.gstin,
  });

  const formattedAmountWords = amountInWordsINR(totals.total_paise);

  return (
    <div className="space-y-6">
      {/* Top Toolbar (Hidden when printing) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/invoices')}
            className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <ArrowLeft className="size-3.5 mr-1.5" />
            <span>All Invoices</span>
          </Button>

          <span className="text-zinc-300 dark:text-zinc-700">|</span>

          <Link
            href={`/deals/${deal.id}`}
            className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
          >
            Deal: {deal.campaign_name}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {invoice.status === 'draft' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUpdatingStatus}
              onClick={() => handleStatusChange('sent')}
              className="min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium touch-manipulation"
            >
              <Send className="size-3.5 mr-1.5 text-blue-500" />
              Mark as Sent
            </Button>
          )}

          {invoice.status !== 'paid' && invoice.status !== 'cancelled' && (
            <Button
              type="button"
              variant="brand"
              size="sm"
              disabled={isUpdatingStatus}
              onClick={() => handleStatusChange('paid')}
              className="min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-semibold gap-1.5 touch-manipulation"
            >
              <CheckCircle2 className="size-3.5 mr-0.5" />
              Mark as Paid
            </Button>
          )}

          {invoice.status !== 'paid' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDeleteDialogOpen(true)}
              className="min-h-[44px] sm:min-h-8 px-3 text-sm sm:text-xs text-muted-foreground hover:text-destructive touch-manipulation"
            >
              <Trash2 className="size-4 sm:size-3.5" />
            </Button>
          )}

          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `Hi ${deal.brand.name} team, sharing invoice ${invoice.invoice_number} for ${deal.campaign_name} (${formatINR(totals.total_paise)}), due ${formatDate(invoice.due_date)}. Pay easily via UPI: ${creator.upi_id}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center min-h-[44px] sm:min-h-8 h-11 sm:h-8 px-3.5 rounded-xl sm:rounded-lg border border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 text-sm sm:text-xs font-semibold gap-1.5 transition-colors touch-manipulation"
          >
            <MessageCircle className="size-4 sm:size-3.5" />
            <span>Share on WhatsApp</span>
          </a>

          <Button
            type="button"
            onClick={handlePrint}
            variant="neo"
            size="sm"
            className="min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-semibold gap-1.5 touch-manipulation"
          >
            <Printer className="size-3.5 mr-0.5" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      {/* Main Printable Invoice Paper (A4 proportions, clean white sheet) */}
      <div className="bg-white text-zinc-900 rounded-2xl border-2 border-foreground shadow-hard print:shadow-none print:border-none print:p-0 print:m-0 max-w-4xl mx-auto p-4 sm:p-8 lg:p-12 space-y-8 relative overflow-hidden">
        {/* Header: Creator Identity & Invoice Classification */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-zinc-200">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400 font-mono">
              {docType.label}
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 font-display">
              {creator.business_name}
            </h1>
            <p className="text-xs text-zinc-600">{creator.full_name}</p>
            <p className="text-xs text-zinc-500 max-w-xs whitespace-pre-wrap leading-relaxed">
              {creator.address}
            </p>
            <div className="pt-2 flex flex-col gap-0.5 text-xs text-zinc-600 font-mono">
              {creator.pan && <span>PAN: <strong>{creator.pan}</strong></span>}
              {creator.gstin && <span>GSTIN: <strong>{creator.gstin}</strong></span>}
            </div>
          </div>

          <div className="space-y-2 sm:text-right">
            <div className="flex items-center sm:justify-end gap-2">
              <StatusBadge status={invoice.status} />
              {invoice.status === 'paid' && (
                <div className="stamp-badge stamp-paid text-[11px] py-0.5 px-2.5">
                  PAID IN FULL
                </div>
              )}
            </div>

            <div className="space-y-1 pt-2">
              <div className="text-xs text-zinc-500 font-mono uppercase">Invoice Number</div>
              <div className="text-xl font-bold tracking-tight font-mono text-zinc-900">
                {invoice.invoice_number}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs pt-1 sm:text-right font-mono">
              <div>
                <span className="text-zinc-400 block text-[10px] uppercase">Issue Date</span>
                <span className="font-medium text-zinc-800">{formatDate(invoice.issue_date)}</span>
              </div>
              <div>
                <span className="text-zinc-400 block text-[10px] uppercase">Payment Due</span>
                <span className="font-semibold text-zinc-900">{formatDate(invoice.due_date)}</span>
              </div>
            </div>

            <div className="text-[11px] text-zinc-500 font-mono">
              Terms: {deal.payment_terms_days === 0 ? 'Immediate / Advance' : `Net ${deal.payment_terms_days} Days`}
            </div>
          </div>
        </div>

        {/* Bill To & Campaign Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
          <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-100 space-y-1.5">
            <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-zinc-400 block">
              Billed To (Sponsor Brand)
            </span>
            <div className="text-sm font-bold text-zinc-900">{deal.brand.name}</div>
            {deal.brand.website && (
              <span className="text-zinc-500 block font-mono text-[11px]">{deal.brand.website}</span>
            )}
            {deal.contact ? (
              <div className="pt-2 text-[11px] text-zinc-600 border-t border-zinc-200/60 space-y-0.5">
                <span className="font-semibold text-zinc-800">{deal.contact.name}</span>
                <span className="text-zinc-400 block uppercase font-mono text-[9px]">{deal.contact.role} Desk</span>
                <span className="text-zinc-600 block font-mono">{deal.contact.email}</span>
              </div>
            ) : (
              <span className="text-[11px] text-zinc-400 italic block">Accounts Payable Desk</span>
            )}
          </div>

          <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-100 space-y-1.5">
            <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-zinc-400 block">
              Campaign & Commercial Reference
            </span>
            <div className="text-sm font-semibold text-zinc-900">{deal.campaign_name}</div>
            <p className="text-zinc-500 text-[11px]">
              Content deliverables and influencer marketing services rendered as per contract agreement.
            </p>
            <div className="pt-2 text-[10px] text-zinc-400 font-mono border-t border-zinc-200/60">
              SAC Code: 998365 (Internet Advertising & Promotional Services)
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="space-y-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[480px] sm:min-w-0 text-xs">
            <thead>
              <tr className="border-b border-zinc-300 text-zinc-400 font-mono text-[10px] uppercase text-left">
                <th className="py-2.5 w-10">#</th>
                <th className="py-2.5">Scope & Deliverable Description</th>
                <th className="py-2.5 text-center w-16">Qty</th>
                <th className="py-2.5 text-right w-28">Rate (INR)</th>
                <th className="py-2.5 text-right w-32">Taxable Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {invoice.line_items.map((item, idx) => (
                <tr key={item.id} className="text-zinc-800">
                  <td className="py-3 font-mono text-zinc-400">{idx + 1}</td>
                  <td className="py-3 font-medium text-zinc-900 whitespace-pre-wrap">
                    {item.description}
                  </td>
                  <td className="py-3 text-center font-mono">{item.quantity}</td>
                  <td className="py-3 text-right font-mono">{formatINR(item.unit_price_paise)}</td>
                  <td className="py-3 text-right font-mono font-semibold">
                    {formatINR(item.amount_paise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Financial Summary & Tax Calculations */}
        <div className="flex flex-col sm:flex-row justify-between gap-6 pt-4 border-t border-zinc-200">
          {/* Left: Amount in words & Notes */}
          <div className="space-y-4 max-w-sm text-xs">
            <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-100 space-y-1">
              <span className="text-[10px] uppercase font-mono font-bold text-zinc-400 block">
                Total Amount In Words
              </span>
              <p className="font-serif italic text-zinc-800 font-medium leading-relaxed">
                {formattedAmountWords}
              </p>
            </div>

            {/* TDS Advisory Notice */}
            {totals.tds_rate > 0 && (
              <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-200/80 text-[11px] text-amber-900 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="size-3.5 text-amber-600 shrink-0" />
                  <span>TDS Compliance Note (Income Tax Act)</span>
                </div>
                <p className="text-amber-800/90 leading-relaxed text-[10px]">
                  Applicable TDS rate is <strong>{totals.tds_rate}%</strong> under Section 194J on the taxable subtotal ({formatINR(totals.subtotal_paise)}). TDS deduction = <strong>{formatINR(totals.tds_paise)}</strong>.
                </p>
                <div className="pt-1 font-mono font-semibold text-xs text-amber-950 flex items-center justify-between border-t border-amber-200/60">
                  <span>Expected Net Bank Transfer:</span>
                  <span>{formatINR(totals.expected_payout_paise)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Right: Subtotal, GST, Total Table */}
          <div className="w-full sm:w-72 space-y-2 text-xs">
            <div className="flex justify-between text-zinc-600 py-1">
              <span>{docType.isTaxInvoice ? 'Taxable Subtotal:' : 'Subtotal:'}</span>
              <span className="font-mono font-medium text-zinc-900">
                {formatINR(totals.subtotal_paise)}
              </span>
            </div>

            {docType.isTaxInvoice && totals.tax_paise > 0 && (
              <div className="space-y-1 py-1 border-t border-zinc-100">
                <div className="flex justify-between text-zinc-600">
                  <span>IGST ({totals.gst_rate}%):</span>
                  <span className="font-mono font-medium text-zinc-900">
                    {formatINR(totals.tax_paise)}
                  </span>
                </div>
              </div>
            )}

            <div className="flex justify-between py-2 border-t-2 border-zinc-900 font-bold text-sm text-zinc-900">
              <span>Total Invoice Amount:</span>
              <span className="font-mono">{formatINR(totals.total_paise)}</span>
            </div>

            {totals.tds_rate > 0 && (
              <>
                <div className="flex justify-between text-zinc-500 py-1 text-[11px] border-t border-zinc-200">
                  <span>Less: TDS ({totals.tds_rate}% on base):</span>
                  <span className="font-mono">- {formatINR(totals.tds_paise)}</span>
                </div>
                <div className="flex justify-between text-zinc-900 py-1 font-bold text-xs border-t border-zinc-200">
                  <span>Net Payable:</span>
                  <span className="font-mono">{formatINR(totals.expected_payout_paise)}</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Payment Methods & Remittance Box */}
        <div className="p-6 rounded-xl border border-zinc-200 bg-zinc-50/70 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          {/* UPI QR Code */}
          <div className="flex flex-col items-center justify-center text-center space-y-2 border-b md:border-b-0 md:border-r border-zinc-200 pb-4 md:pb-0 md:pr-4">
            <div className="p-3 bg-white rounded-xl border border-zinc-200 shadow-2xs">
              <Image
                src={qrCodeDataUrl}
                alt={`UPI QR Code for ${invoice.invoice_number}`}
                width={192}
                height={192}
                className="size-48 sm:size-36"
                unoptimized
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 font-mono block">
                Instant UPI Scan & Pay
              </span>
              <span className="font-mono font-semibold text-zinc-800 text-[11px] block">
                {creator.upi_id}
              </span>
            </div>

            {/* Mobile Intent link (hidden on paper print) */}
            <a
              href={upiPaymentUrl}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline print:hidden pt-1"
            >
              <Smartphone className="size-3" />
              <span>Tap to Pay on Phone</span>
            </a>
          </div>

          {/* Direct Bank Account Remittance */}
          <div className="md:col-span-2 space-y-3 flex flex-col justify-center">
            <div className="flex items-center gap-2">
              <Landmark className="size-4 text-zinc-600" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 font-mono">
                Direct NEFT / RTGS / IMPS Bank Transfer
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-zinc-400 block text-[10px] uppercase font-mono">
                  Beneficiary Name
                </span>
                <span className="font-medium text-zinc-900 block">
                  {creator.bank_details?.beneficiary_name || creator.business_name}
                </span>
              </div>

              <div>
                <span className="text-zinc-400 block text-[10px] uppercase font-mono">
                  Bank Name
                </span>
                <span className="font-medium text-zinc-900 block">
                  {creator.bank_details?.bank_name || 'Designated Bank'}
                </span>
              </div>

              <div>
                <span className="text-zinc-400 block text-[10px] uppercase font-mono">
                  Account Number
                </span>
                <span className="font-mono font-bold text-zinc-900 block">
                  {creator.bank_details?.account_number || 'Available on request'}
                </span>
              </div>

              <div>
                <span className="text-zinc-400 block text-[10px] uppercase font-mono">
                  IFSC Code
                </span>
                <span className="font-mono font-bold text-zinc-900 block">
                  {creator.bank_details?.ifsc || 'Available on request'}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-zinc-500 pt-1">
              Please include invoice reference <strong>{invoice.invoice_number}</strong> in the bank remittance remarks.
            </p>
          </div>
        </div>

        {/* Invoice Legal Footer & Signature */}
        <div className="pt-6 border-t border-zinc-200 flex flex-col sm:flex-row items-end justify-between gap-6 text-xs">
          <div className="text-[10px] text-zinc-400 space-y-1">
            <p>1. {docType.footerText}</p>
            <p>2. Please remit payment on or before the due date ({formatDate(invoice.due_date)}).</p>
          </div>

          <div className="text-right space-y-8 sm:w-56">
            <div className="text-xs font-semibold text-zinc-900">
              For {creator.business_name}
            </div>
            <div className="pt-4 border-t border-zinc-300 text-[11px] text-zinc-500">
              Authorized Signatory
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Delete Invoice</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500">
              Are you sure you want to delete invoice {invoice.invoice_number}? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteDialogOpen(false)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium touch-manipulation"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium touch-manipulation"
            >
              {isDeleting ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : null}
              Confirm Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
