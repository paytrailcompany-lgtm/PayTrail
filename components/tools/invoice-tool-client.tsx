'use client';

import * as React from 'react';
import { useState, useEffect, useTransition } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  FileText,
  Printer,
  Download,
  Plus,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Building2,
  User,
  CreditCard,
  Calendar,
  Save,
  ArrowRight,
  ExternalLink,
  Info,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PrintableInvoiceSheet, type FreeInvoiceData, type FreeInvoiceItem } from './printable-invoice-sheet';
import { saveToolInvoiceAsDealAction } from '@/app/tools/actions';
import { COMMON_TDS_RATES } from '@/lib/tools/tax-rates';
import { calculateInvoiceTotals, roundHalfUpPaise } from '@/lib/invoice-math';
import { cn } from '@/lib/utils';

interface InvoiceToolClientProps {
  currentUser?: {
    id: string;
    email?: string;
  } | null;
}

function getDefaultInvoiceData(): FreeInvoiceData {
  const today = new Date().toISOString().split('T')[0];
  const defaultDue = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  return {
    invoiceNumber: `INV-${new Date().getFullYear()}-001`,
    issueDate: today,
    dueDate: defaultDue,
    creatorBusinessName: '',
    creatorFullName: '',
    creatorAddress: '',
    creatorPan: '',
    creatorGstin: '',
    creatorUpiId: '',
    creatorBankName: '',
    creatorAccountNumber: '',
    creatorIfsc: '',
    creatorBeneficiaryName: '',
    clientName: '',
    clientAddress: '',
    clientGstin: '',
    clientEmail: '',
    lineItems: [
      {
        id: '1',
        description: 'Sponsored YouTube Dedicated Video Integration (60-90s)',
        quantity: 1,
        rateINR: 50000,
        amountINR: 50000,
      },
    ],
    gstRate: 18,
    tdsRate: 10,
    isIntraState: false,
    notes: 'Payment is due within 30 days of invoice date. Please transfer directly to the provided bank account or UPI ID.',
    qrCodeDataUrl: '',
  };
}

export function InvoiceToolClient({ currentUser }: InvoiceToolClientProps) {
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [showPostDownloadModal, setShowPostDownloadModal] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message?: string;
    dealId?: string;
  }>({ type: 'idle' });

  // Invoice State
  const [invoice, setInvoice] = useState<FreeInvoiceData>(getDefaultInvoiceData);

  // Generate UPI QR code whenever UPI ID or payable amount changes
  useEffect(() => {
    let isCancelled = false;

    async function generateQr() {
      if (!invoice.creatorUpiId || !invoice.creatorUpiId.includes('@')) {
        setInvoice((prev) => ({ ...prev, qrCodeDataUrl: undefined }));
        return;
      }

      // Calculate expected bank payout via centralized money math module
      const totals = calculateInvoiceTotals({
        lineItems: invoice.lineItems.map((i, idx) => ({
          id: i.id || `item-${idx}`,
          description: i.description,
          quantity: i.quantity || 1,
          unit_price_paise: roundHalfUpPaise((i.rateINR || 0) * 100),
          amount_paise: roundHalfUpPaise((i.amountINR || 0) * 100),
        })),
        gstRate: invoice.gstRate,
        tdsRate: invoice.tdsRate,
        isIntraState: invoice.isIntraState,
        creatorGstin: invoice.creatorGstin,
      });
      const expectedBankAmount = totals.expected_payout_paise / 100;

      const payeeName = encodeURIComponent(
        invoice.creatorBusinessName || invoice.creatorFullName || 'Creator'
      );
      const upiUrl = `upi://pay?pa=${encodeURIComponent(
        invoice.creatorUpiId.trim()
      )}&pn=${payeeName}&am=${expectedBankAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
        `Invoice ${invoice.invoiceNumber}`
      )}`;

      try {
        const dataUrl = await QRCode.toDataURL(upiUrl, {
          margin: 1,
          width: 256,
          color: {
            dark: '#0B0B0B',
            light: '#FFFFFF',
          },
        });
        if (!isCancelled) {
          setInvoice((prev) => ({ ...prev, qrCodeDataUrl: dataUrl }));
        }
      } catch (err) {
        console.error('Failed to generate UPI QR code:', err);
      }
    }

    generateQr();

    return () => {
      isCancelled = true;
    };
  }, [
    invoice.creatorUpiId,
    invoice.creatorBusinessName,
    invoice.creatorFullName,
    invoice.invoiceNumber,
    invoice.lineItems,
    invoice.gstRate,
    invoice.tdsRate,
  ]);

  // Line Items helpers
  const handleItemChange = (index: number, field: keyof FreeInvoiceItem, val: string | number) => {
    const updated = [...invoice.lineItems];
    const current = { ...updated[index] };

    if (field === 'description') {
      current.description = String(val);
    } else if (field === 'quantity') {
      const q = Math.max(1, parseInt(String(val), 10) || 1);
      current.quantity = q;
      current.amountINR = q * current.rateINR;
    } else if (field === 'rateINR') {
      const r = Math.max(0, parseFloat(String(val)) || 0);
      current.rateINR = r;
      current.amountINR = current.quantity * r;
    }

    updated[index] = current;
    setInvoice((prev) => ({ ...prev, lineItems: updated }));
  };

  const handleAddItem = () => {
    setInvoice((prev) => ({
      ...prev,
      lineItems: [
        ...prev.lineItems,
        {
          id: String(Date.now()),
          description: '',
          quantity: 1,
          rateINR: 0,
          amountINR: 0,
        },
      ],
    }));
  };

  const handleRemoveItem = (index: number) => {
    if (invoice.lineItems.length <= 1) return;
    setInvoice((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((_, i) => i !== index),
    }));
  };

  // Browser print / PDF export
  const handlePrintPdf = () => {
    window.print();
    // After triggering print dialog, show post-download engagement modal
    setTimeout(() => {
      setShowPostDownloadModal(true);
    }, 1200);
  };

  // Save as Deal action for logged-in creators
  const handleSaveAsDeal = () => {
    setSaveStatus({ type: 'idle' });

    if (!invoice.clientName.trim()) {
      setSaveStatus({
        type: 'error',
        message: 'Please enter a Client / Brand Name before saving.',
      });
      return;
    }

    startTransition(async () => {
      const res = await saveToolInvoiceAsDealAction({
        invoiceNumber: invoice.invoiceNumber,
        dealDate: invoice.issueDate,
        dueDate: invoice.dueDate,
        clientName: invoice.clientName,
        clientEmail: invoice.clientEmail || undefined,
        clientAddress: invoice.clientAddress || undefined,
        clientGstin: invoice.clientGstin || undefined,
        lineItems: invoice.lineItems,
        gstRate: invoice.gstRate,
        tdsRate: invoice.tdsRate,
        notes: invoice.notes,
      });

      if (res.error) {
        setSaveStatus({
          type: 'error',
          message: res.error,
        });
      } else {
        setSaveStatus({
          type: 'success',
          dealId: res.dealId,
          message: 'Invoice successfully registered into your PayTrail deals!',
        });
      }
    });
  };

  return (
    <div className="w-full">
      {/* Action Header Banner */}
      <div className="print:hidden mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl border-2 border-foreground/15 bg-card shadow-soft">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-brand/10 border border-brand/30 flex items-center justify-center text-brand">
            <FileText className="size-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-foreground text-lg leading-tight">
              Free Creator Invoice Generator
            </h2>
            <p className="text-xs text-muted-foreground">
              Browser-only generation &bull; Zero server storage &bull; GST, TDS &amp; UPI QR ready
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Mobile view switch */}
          <div className="flex xl:hidden rounded-lg border border-foreground/20 p-0.5 bg-muted">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className={cn(
                'px-3 py-1 text-xs font-semibold rounded-md transition-colors',
                activeTab === 'editor'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Edit Details
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={cn(
                'px-3 py-1 text-xs font-semibold rounded-md transition-colors',
                activeTab === 'preview'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Preview A4
            </button>
          </div>

          {currentUser ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSaveAsDeal}
              disabled={isPending}
              className="font-semibold gap-1.5"
            >
              <Save className="size-4 text-brand" />
              {isPending ? 'Saving Deal...' : 'Save as Deal'}
            </Button>
          ) : (
            <Link
              href="/signup?ref=invoice-tool"
              className={cn(
                buttonVariants({ variant: 'outline', size: 'sm' }),
                'font-semibold gap-1.5'
              )}
            >
              <Save className="size-4 text-muted-foreground" />
              Sign in to Track
            </Link>
          )}

          <Button
            type="button"
            variant="brand"
            size="sm"
            onClick={handlePrintPdf}
            className="font-bold gap-1.5 shadow-hard-orange hover:shadow-hard-orange"
          >
            <Download className="size-4" />
            Download PDF / Print
          </Button>
        </div>
      </div>

      {/* Save Status Notification Banner */}
      {saveStatus.message && (
        <div
          className={cn(
            'print:hidden mb-6 p-4 rounded-xl border flex items-center justify-between gap-3 text-sm font-medium',
            saveStatus.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
              : 'bg-destructive/10 border-destructive/30 text-destructive'
          )}
        >
          <div className="flex items-center gap-2.5">
            {saveStatus.type === 'success' ? (
              <CheckCircle2 className="size-5 shrink-0" />
            ) : (
              <AlertCircle className="size-5 shrink-0" />
            )}
            <span>{saveStatus.message}</span>
          </div>
          {saveStatus.dealId && (
            <Link
              href={`/deals/${saveStatus.dealId}`}
              className="underline text-xs font-bold hover:opacity-80"
            >
              View Deal &rarr;
            </Link>
          )}
        </div>
      )}

      {/* Main Split Layout: Left Form + Right Live Sheet */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left Side: Form Controls */}
        <div
          className={cn(
            'xl:col-span-6 space-y-6 print:hidden',
            activeTab === 'preview' ? 'hidden xl:block' : 'block'
          )}
        >
          {/* Section 1: Basic Invoice Meta */}
          <div className="p-5 rounded-xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
            <div className="flex items-center gap-2 text-foreground font-bold text-sm">
              <Calendar className="size-4 text-brand" />
              <span>1. Invoice Metadata</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Invoice # *
                </label>
                <Input
                  value={invoice.invoiceNumber}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, invoiceNumber: e.target.value }))
                  }
                  placeholder="INV-2026-001"
                  className="font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Issue Date *
                </label>
                <Input
                  type="date"
                  value={invoice.issueDate}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, issueDate: e.target.value }))
                  }
                  className="text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Due Date *
                </label>
                <Input
                  type="date"
                  value={invoice.dueDate}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, dueDate: e.target.value }))
                  }
                  className="text-sm"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Creator Details (Billed By) */}
          <div className="p-5 rounded-xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
            <div className="flex items-center gap-2 text-foreground font-bold text-sm">
              <User className="size-4 text-brand" />
              <span>2. Creator Details (Your Profile)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Business / Brand Name *
                </label>
                <Input
                  value={invoice.creatorBusinessName}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, creatorBusinessName: e.target.value }))
                  }
                  placeholder="e.g. Rahul Sharma Media / Studio"
                  className="text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Your Full Legal Name
                </label>
                <Input
                  value={invoice.creatorFullName}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, creatorFullName: e.target.value }))
                  }
                  placeholder="e.g. Rahul Sharma"
                  className="text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground/80 mb-1">
                Your Registered Address
              </label>
              <Input
                value={invoice.creatorAddress}
                onChange={(e) =>
                  setInvoice((prev) => ({ ...prev, creatorAddress: e.target.value }))
                }
                placeholder="Studio 402, Bandra West, Mumbai, MH - 400050"
                className="text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Your PAN Number (for TDS credit)
                </label>
                <Input
                  value={invoice.creatorPan}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, creatorPan: e.target.value.toUpperCase() }))
                  }
                  placeholder="ABCDE1234F"
                  maxLength={10}
                  className="font-mono text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Your GSTIN (Leave blank if unregistered)
                </label>
                <Input
                  value={invoice.creatorGstin}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, creatorGstin: e.target.value.toUpperCase() }))
                  }
                  placeholder="27ABCDE1234F1Z5"
                  maxLength={15}
                  className="font-mono text-sm uppercase"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Client Details (Billed To) */}
          <div className="p-5 rounded-xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
            <div className="flex items-center gap-2 text-foreground font-bold text-sm">
              <Building2 className="size-4 text-brand" />
              <span>3. Brand / Client Details (Billed To)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Brand / Company Name *
                </label>
                <Input
                  value={invoice.clientName}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, clientName: e.target.value }))
                  }
                  placeholder="e.g. Mamaearth (Honasa Consumer Ltd)"
                  className="text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Brand Contact Email
                </label>
                <Input
                  type="email"
                  value={invoice.clientEmail}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, clientEmail: e.target.value }))
                  }
                  placeholder="finance@brand.com"
                  className="text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground/80 mb-1">
                Client Billing Address
              </label>
              <Input
                value={invoice.clientAddress}
                onChange={(e) =>
                  setInvoice((prev) => ({ ...prev, clientAddress: e.target.value }))
                }
                placeholder="Plot 45, Sector 44, Gurgaon, HR - 122003"
                className="text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground/80 mb-1">
                Client GSTIN (if applicable)
              </label>
              <Input
                value={invoice.clientGstin}
                onChange={(e) =>
                  setInvoice((prev) => ({ ...prev, clientGstin: e.target.value.toUpperCase() }))
                }
                placeholder="06AABCH1234D1Z2"
                maxLength={15}
                className="font-mono text-sm uppercase"
              />
            </div>
          </div>

          {/* Section 4: Line Items */}
          <div className="p-5 rounded-xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
            <div className="flex items-center justify-between text-foreground font-bold text-sm">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-brand" />
                <span>4. Deliverables &amp; Line Items</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleAddItem}
                className="gap-1 font-semibold text-xs"
              >
                <Plus className="size-3.5" />
                Add Item
              </Button>
            </div>

            <div className="space-y-3">
              {invoice.lineItems.map((item, index) => (
                <div
                  key={item.id}
                  className="p-3 rounded-lg border border-foreground/15 bg-muted/40 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-muted-foreground">
                      #{index + 1}
                    </span>
                    {invoice.lineItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        className="text-muted-foreground hover:text-destructive p-1 transition-colors"
                        title="Remove line item"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                      Description of Deliverable
                    </label>
                    <Input
                      value={item.description}
                      onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                      placeholder="e.g. 1 Dedicated YouTube Video (8-10 mins) + 1 Instagram Reel"
                      className="text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                        Qty
                      </label>
                      <Input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                        className="text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                        Rate (₹)
                      </label>
                      <Input
                        type="number"
                        min="0"
                        value={item.rateINR}
                        onChange={(e) => handleItemChange(index, 'rateINR', e.target.value)}
                        className="text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-foreground/70 mb-0.5">
                        Amount (₹)
                      </label>
                      <div className="h-9 px-3 flex items-center rounded-md border border-input bg-card font-mono text-xs font-semibold text-foreground">
                        ₹{item.amountINR.toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 5: GST, TDS & Tax Settings */}
          <div className="p-5 rounded-xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
            <div className="flex items-center gap-2 text-foreground font-bold text-sm">
              <Info className="size-4 text-brand" />
              <span>5. Tax Treatment (GST &amp; TDS Rates)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  GST Rate
                </label>
                <select
                  value={invoice.gstRate}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, gstRate: Number(e.target.value) }))
                  }
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-foreground text-sm focus:outline-hidden focus:ring-2 focus:ring-brand"
                >
                  <option value={0}>0% - Not Registered / Exempt</option>
                  <option value={5}>5% - Lower GST</option>
                  <option value={12}>12% - Service rate</option>
                  <option value={18}>18% - Standard Creative / Agency GST</option>
                  <option value={28}>28% - Luxury rate</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  TDS Section (Income Tax)
                </label>
                <select
                  value={invoice.tdsRate}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, tdsRate: Number(e.target.value) }))
                  }
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-foreground text-sm focus:outline-hidden focus:ring-2 focus:ring-brand"
                >
                  <option value={0}>0% - No TDS</option>
                  <option value={1}>1% - Section 194C (Individual Contractor)</option>
                  <option value={2}>2% - Section 194C (Company / Agency) or 194J(a)</option>
                  <option value={10}>10% - Section 194J (Professional / Influencer Standard)</option>
                </select>
              </div>
            </div>

            {invoice.gstRate > 0 && (
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="intraState"
                  checked={invoice.isIntraState}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, isIntraState: e.target.checked }))
                  }
                  className="rounded border-input text-brand focus:ring-brand"
                />
                <label htmlFor="intraState" className="text-xs text-foreground/80 cursor-pointer">
                  Both creator and client are in the same Indian State (Split into 9% CGST + 9% SGST instead of 18% IGST)
                </label>
              </div>
            )}
          </div>

          {/* Section 6: Payment Details & Banking */}
          <div className="p-5 rounded-xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
            <div className="flex items-center gap-2 text-foreground font-bold text-sm">
              <CreditCard className="size-4 text-brand" />
              <span>6. Payment Details (UPI &amp; Bank Wire)</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground/80 mb-1">
                Your UPI ID (Generates Dynamic QR Code on Invoice)
              </label>
              <Input
                value={invoice.creatorUpiId}
                onChange={(e) =>
                  setInvoice((prev) => ({ ...prev, creatorUpiId: e.target.value.trim() }))
                }
                placeholder="yourname@okaxis / yourname@okhdfcbank"
                className="text-sm font-mono"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Brands can scan the QR code to pay instantly via PhonePe, Google Pay, or Paytm.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Bank Name
                </label>
                <Input
                  value={invoice.creatorBankName}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, creatorBankName: e.target.value }))
                  }
                  placeholder="HDFC Bank / ICICI Bank"
                  className="text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Account Beneficiary Name
                </label>
                <Input
                  value={invoice.creatorBeneficiaryName}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, creatorBeneficiaryName: e.target.value }))
                  }
                  placeholder="Rahul Sharma Media"
                  className="text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Account Number
                </label>
                <Input
                  value={invoice.creatorAccountNumber}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, creatorAccountNumber: e.target.value }))
                  }
                  placeholder="50100234891023"
                  className="font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  IFSC Code
                </label>
                <Input
                  value={invoice.creatorIfsc}
                  onChange={(e) =>
                    setInvoice((prev) => ({ ...prev, creatorIfsc: e.target.value.toUpperCase() }))
                  }
                  placeholder="HDFC0000123"
                  maxLength={11}
                  className="font-mono text-sm uppercase"
                />
              </div>
            </div>
          </div>

          {/* Section 7: Notes & Terms */}
          <div className="p-5 rounded-xl border-2 border-foreground/15 bg-card shadow-soft space-y-4">
            <label className="block text-xs font-semibold text-foreground/80">
              Payment Terms &amp; Custom Notes
            </label>
            <textarea
              value={invoice.notes}
              onChange={(e) => setInvoice((prev) => ({ ...prev, notes: e.target.value }))}
              rows={3}
              className="w-full p-3 rounded-md border border-input bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-brand font-mono"
              placeholder="e.g. In case of payment delay beyond 30 days, 1.5% monthly late fee applies as per agreed deal terms."
            />
          </div>
        </div>

        {/* Right Side: Sticky Live Printable Sheet */}
        <div
          className={cn(
            'xl:col-span-6 sticky top-24',
            activeTab === 'editor' ? 'hidden xl:block' : 'block'
          )}
        >
          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground print:hidden">
            <span className="font-semibold flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              Live A4 Sheet Preview
            </span>
            <span>Print ready (Standard A4)</span>
          </div>

          <div className="overflow-x-auto max-w-full pb-4">
            <PrintableInvoiceSheet data={invoice} />
          </div>
        </div>
      </div>

      {/* Post-Download / Engagement Modal */}
      {showPostDownloadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-fade-in print:hidden">
          <div className="w-full max-w-md p-6 rounded-2xl border-2 border-foreground/20 bg-card shadow-hard space-y-5">
            <div className="size-12 rounded-xl bg-brand/10 border border-brand/30 flex items-center justify-center text-brand">
              <Sparkles className="size-6" />
            </div>

            <div>
              <h3 className="font-display font-black text-foreground text-xl leading-tight">
                Invoice Downloaded!
              </h3>
              <p className="text-sm text-muted-foreground mt-1.5">
                Now comes the hard part: will the brand pay you on time? Over 70% of brand payments in India get delayed past 30 days.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-brand/30 bg-brand-tint/30 space-y-2">
              <div className="text-xs font-bold text-brand-dark flex items-center gap-1.5">
                <CheckCircle2 className="size-4" />
                Track this payment and send automatic reminders
              </div>
              <p className="text-xs text-foreground/80 leading-relaxed">
                PayTrail tracks payment due dates, sends automated WhatsApp and email reminders to brand finance desks, and computes TDS certificates.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
              <Link
                href="/signup?ref=free-invoice-generator"
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'default' }),
                  'w-full font-bold gap-2 shadow-hard-orange'
                )}
              >
                Create Free Account
                <ArrowRight className="size-4" />
              </Link>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setShowPostDownloadModal(false)}
                className="w-full sm:w-auto font-semibold"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
