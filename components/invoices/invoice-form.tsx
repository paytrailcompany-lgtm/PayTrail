'use client';

import * as React from 'react';
import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createInvoiceAction } from '@/app/(dashboard)/invoices/actions';
import {
  calculateInvoiceTotals,
  type InvoiceLineItem,
} from '@/lib/invoice-math';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  FileText,
  Plus,
  Trash2,
  Loader2,
  Building2,
  Receipt,
  QrCode,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';

export interface DealOption {
  id: string;
  campaign_name: string;
  total_amount_paise: number;
  payment_terms_days: number;
  deliverables: string;
  deal_date: string;
  brand: {
    id: string;
    name: string;
    category?: string;
  };
  milestones: {
    id: string;
    label: string;
    custom_label: string | null;
    amount_paise: number;
    due_date: string;
    status: string;
  }[];
}

interface InvoiceFormProps {
  deals: DealOption[];
  creatorProfile: {
    business_name: string;
    full_name: string;
    pan: string | null;
    gstin: string | null;
    upi_id: string;
    address: string;
  };
  suggestedInvoiceNumber: string;
  initialDealId?: string;
  initialMilestoneId?: string;
}

export function InvoiceForm({
  deals,
  creatorProfile,
  suggestedInvoiceNumber,
  initialDealId,
  initialMilestoneId,
}: InvoiceFormProps) {
  const router = useRouter();

  // Find initial deal
  const defaultDeal =
    deals.find((d) => d.id === initialDealId) || (deals.length > 0 ? deals[0] : null);

  const [selectedDealId, setSelectedDealId] = useState<string>(defaultDeal?.id || '');
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>(
    initialMilestoneId || ''
  );

  const selectedDeal = deals.find((d) => d.id === selectedDealId) || null;

  // Invoice meta
  const todayStr = new Date().toISOString().split('T')[0];
  const [invoiceNumber, setInvoiceNumber] = useState(suggestedInvoiceNumber);
  const [issueDate, setIssueDate] = useState(todayStr);

  // Compute default due date based on payment terms
  const defaultDueDate = useMemo(() => {
    const terms = selectedDeal?.payment_terms_days ?? 15;
    const d = new Date();
    d.setDate(d.getDate() + terms);
    return d.toISOString().split('T')[0];
  }, [selectedDeal]);

  const [dueDate, setDueDate] = useState(defaultDueDate);

  // Tax settings: If creator has GSTIN, default to 18%, else 0%
  const hasGstin = Boolean(creatorProfile.gstin && creatorProfile.gstin.trim().length > 0);
  const [gstRate, setGstRate] = useState<number>(hasGstin ? 18 : 0);
  const [isIntraState, setIsIntraState] = useState<boolean>(false); // default Inter-state (IGST)
  const [tdsRate, setTdsRate] = useState<number>(10); // default Sec 194J 10%

  // Line items state
  const [lineItems, setLineItems] = useState<
    { id: string; description: string; quantity: number; unitPriceRupees: number }[]
  >(() => {
    if (!defaultDeal) {
      return [{ id: '1', description: 'Brand Deliverables & Content Creation', quantity: 1, unitPriceRupees: 50000 }];
    }

    // If milestone was specified
    if (initialMilestoneId) {
      const m = defaultDeal.milestones.find((item) => item.id === initialMilestoneId);
      if (m) {
        const stage = m.label === 'custom' ? m.custom_label || 'Milestone' : m.label.replace(/_/g, ' ').toUpperCase();
        return [
          {
            id: '1',
            description: `${defaultDeal.campaign_name} - ${stage}`,
            quantity: 1,
            unitPriceRupees: paiseToRupees(m.amount_paise),
          },
        ];
      }
    }

    // Default to deal deliverables
    return [
      {
        id: '1',
        description: defaultDeal.deliverables || `${defaultDeal.campaign_name} Deliverables`,
        quantity: 1,
        unitPriceRupees: paiseToRupees(defaultDeal.total_amount_paise),
      },
    ];
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Switch deal and auto-populate
  const handleDealChange = (newDealId: string) => {
    setSelectedDealId(newDealId);
    setSelectedMilestoneId('');
    const deal = deals.find((d) => d.id === newDealId);
    if (deal) {
      setLineItems([
        {
          id: Date.now().toString(),
          description: deal.deliverables || `${deal.campaign_name} Deliverables`,
          quantity: 1,
          unitPriceRupees: paiseToRupees(deal.total_amount_paise),
        },
      ]);
      const d = new Date();
      d.setDate(d.getDate() + (deal.payment_terms_days || 15));
      setDueDate(d.toISOString().split('T')[0]);
    }
  };

  // Switch milestone and auto-populate
  const handleMilestoneChange = (milestoneId: string) => {
    setSelectedMilestoneId(milestoneId);
    if (!selectedDeal) return;

    if (!milestoneId) {
      // Revert to entire deal
      setLineItems([
        {
          id: Date.now().toString(),
          description: selectedDeal.deliverables || `${selectedDeal.campaign_name} Deliverables`,
          quantity: 1,
          unitPriceRupees: paiseToRupees(selectedDeal.total_amount_paise),
        },
      ]);
    } else {
      const m = selectedDeal.milestones.find((item) => item.id === milestoneId);
      if (m) {
        const stage = m.label === 'custom' ? m.custom_label || 'Milestone' : m.label.replace(/_/g, ' ').toUpperCase();
        setLineItems([
          {
            id: Date.now().toString(),
            description: `${selectedDeal.campaign_name} - ${stage}`,
            quantity: 1,
            unitPriceRupees: paiseToRupees(m.amount_paise),
          },
        ]);
        if (m.due_date) {
          setDueDate(m.due_date);
        }
      }
    }
  };

  // Line item helpers
  const addLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        description: '',
        quantity: 1,
        unitPriceRupees: 0,
      },
    ]);
  };

  const removeLineItem = (id: string) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  const updateLineItem = (
    id: string,
    field: 'description' | 'quantity' | 'unitPriceRupees',
    value: string | number
  ) => {
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return { ...item, [field]: value };
        }
        return item;
      })
    );
  };

  // Live Math calculations
  const mathLineItems: InvoiceLineItem[] = useMemo(() => {
    return lineItems.map((item) => {
      const unitPricePaise = rupeesToPaise(item.unitPriceRupees || 0);
      return {
        id: item.id,
        description: item.description,
        quantity: item.quantity || 1,
        unit_price_paise: unitPricePaise,
        amount_paise: unitPricePaise * (item.quantity || 1),
      };
    });
  }, [lineItems]);

  const totals = useMemo(() => {
    return calculateInvoiceTotals({
      lineItems: mathLineItems,
      gstRate,
      tdsRate,
      isIntraState,
    });
  }, [mathLineItems, gstRate, tdsRate, isIntraState]);

  // Form submit handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (!selectedDealId) {
      setFormError('Please select a brand deal to invoice.');
      return;
    }

    if (lineItems.some((item) => !item.description.trim())) {
      setFormError('All line items must have a description.');
      return;
    }

    setIsSubmitting(true);

    const payload = {
      deal_id: selectedDealId,
      milestone_id: selectedMilestoneId ? selectedMilestoneId : null,
      invoice_number: invoiceNumber.trim(),
      issue_date: issueDate,
      due_date: dueDate,
      gst_rate: gstRate,
      tds_rate: tdsRate,
      is_intra_state: isIntraState,
      line_items: lineItems.map((item) => ({
        id: item.id,
        description: item.description.trim(),
        quantity: item.quantity,
        unit_price_rupees: item.unitPriceRupees,
      })),
    };

    const res = await createInvoiceAction(payload);

    if (res.error) {
      setFormError(res.error);
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      setIsSubmitting(false);
      return;
    }

    if (res.invoiceId) {
      router.push(`/invoices/${res.invoiceId}`);
    }
  };

  if (deals.length === 0) {
    return (
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
        <CardContent className="py-12 text-center space-y-3">
          <Receipt className="size-10 text-zinc-400 mx-auto" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            No brand deals available to invoice
          </h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto">
            You must log a brand deal before generating an invoice.
          </p>
          <div className="pt-2">
            <Button
              type="button"
              onClick={() => router.push('/deals/new')}
              className="text-xs font-medium"
            >
              Log New Deal
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8 pb-24 lg:pb-0">
      {formError && (
        <Alert variant="destructive" className="border-red-200 dark:border-red-900">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-medium">{formError}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Invoice Form Fields (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Deal & Milestone Selection */}
          <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Building2 className="size-4 text-zinc-500" />
                Select Brand Deal
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500">
                Choose the brand sponsorship and optional milestone stage to bill.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="deal_id" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Brand Deal *
                  </Label>
                  <select
                    id="deal_id"
                    value={selectedDealId}
                    onChange={(e) => handleDealChange(e.target.value)}
                    className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-zinc-950 dark:focus:ring-zinc-300 touch-manipulation"
                  >
                    {deals.map((deal) => (
                      <option key={deal.id} value={deal.id}>
                        {deal.brand.name} — {deal.campaign_name} ({formatINR(deal.total_amount_paise)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="milestone_id" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Specific Milestone (Optional)
                  </Label>
                  <select
                    id="milestone_id"
                    value={selectedMilestoneId}
                    onChange={(e) => handleMilestoneChange(e.target.value)}
                    className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-zinc-950 dark:focus:ring-zinc-300 touch-manipulation"
                  >
                    <option value="">Full Deal Contract (Consolidated)</option>
                    {selectedDeal?.milestones.map((m) => {
                      const label =
                        m.label === 'custom'
                          ? m.custom_label || 'Milestone'
                          : m.label.replace(/_/g, ' ').toUpperCase();
                      return (
                        <option key={m.id} value={m.id}>
                          {label} — {formatINR(m.amount_paise)} (Due {m.due_date})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Invoice Numbers & Dates */}
          <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Receipt className="size-4 text-zinc-500" />
                Invoice Identification & Dates
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="invoice_number" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Invoice Number *
                  </Label>
                  <Input
                    id="invoice_number"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="INV-2026-001"
                    className="font-mono text-base md:text-xs h-11 md:h-9 touch-manipulation"
                    required
                  />
                  {fieldErrors.invoice_number && (
                    <p className="text-[11px] text-red-500 font-medium">
                      {fieldErrors.invoice_number[0]}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="issue_date" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Issue Date *
                  </Label>
                  <Input
                    id="issue_date"
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="text-base md:text-xs font-mono h-11 md:h-9 touch-manipulation"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="due_date" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Payment Due Date *
                  </Label>
                  <Input
                    id="due_date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="text-base md:text-xs font-mono h-11 md:h-9 touch-manipulation"
                    required
                  />
                  {fieldErrors.due_date && (
                    <p className="text-[11px] text-red-500 font-medium">
                      {fieldErrors.due_date[0]}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Line Items Table */}
          <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
            <CardHeader className="pb-4 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                  <FileText className="size-4 text-zinc-500" />
                  Deliverables & Line Items
                </CardTitle>
                <CardDescription className="text-xs text-zinc-500 mt-0.5">
                  Scope of content or campaign obligations billed.
                </CardDescription>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addLineItem}
                className="h-10 sm:h-8 px-3 text-sm sm:text-xs font-medium touch-manipulation"
              >
                <Plus className="size-3.5 sm:size-3 mr-1" />
                Add Item
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                {lineItems.map((item, idx) => {
                  const lineTotalPaise =
                    rupeesToPaise(item.unitPriceRupees || 0) * (item.quantity || 1);

                  return (
                    <div
                      key={item.id}
                      className="p-3.5 sm:p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 space-y-3 sm:space-y-0 sm:flex sm:flex-row sm:items-center sm:gap-3 text-xs"
                    >
                      <div className="flex-1 w-full space-y-1">
                        <Label className="text-[10px] text-zinc-400 uppercase font-mono">
                          Description #{idx + 1}
                        </Label>
                        <Input
                          value={item.description}
                          onChange={(e) =>
                            updateLineItem(item.id, 'description', e.target.value)
                          }
                          placeholder="e.g. 1 Dedicated YouTube Video (8-10 min) + 2 IG Reels"
                          className="h-11 sm:h-9 text-base sm:text-xs bg-white dark:bg-zinc-900 touch-manipulation"
                          required
                        />
                      </div>

                      {/* Mobile grid for Qty & Rate; inline on desktop */}
                      <div className="grid grid-cols-2 gap-2.5 sm:contents">
                        <div className="w-full sm:w-24 sm:shrink-0 space-y-1">
                          <Label className="text-[10px] text-zinc-400 uppercase font-mono">
                            Qty
                          </Label>
                          <Input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            value={item.quantity}
                            onChange={(e) =>
                              updateLineItem(item.id, 'quantity', parseInt(e.target.value, 10) || 1)
                            }
                            className="h-11 sm:h-9 text-base sm:text-xs font-mono bg-white dark:bg-zinc-900 touch-manipulation"
                            required
                          />
                        </div>

                        <div className="w-full sm:w-36 sm:shrink-0 space-y-1">
                          <Label className="text-[10px] text-zinc-400 uppercase font-mono">
                            Rate (₹)
                          </Label>
                          <Input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            value={item.unitPriceRupees}
                            onChange={(e) =>
                              updateLineItem(item.id, 'unitPriceRupees', parseFloat(e.target.value) || 0)
                            }
                            className="h-11 sm:h-9 text-base sm:text-xs font-mono bg-white dark:bg-zinc-900 touch-manipulation"
                            required
                          />
                        </div>
                      </div>

                      {/* Mobile bottom row for Total & Trash; inline on desktop */}
                      <div className="flex sm:contents items-center justify-between pt-2 border-t sm:border-t-0 border-zinc-200/60 dark:border-zinc-800/60">
                        <div className="sm:w-28 sm:shrink-0 sm:text-right space-y-1">
                          <Label className="text-[10px] text-zinc-400 uppercase font-mono block sm:inline">
                            Amount
                          </Label>
                          <div className="sm:h-9 flex items-center sm:justify-end font-mono font-bold text-sm sm:text-xs text-zinc-900 dark:text-zinc-100">
                            {formatINR(lineTotalPaise)}
                          </div>
                        </div>

                        <div className="shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeLineItem(item.id)}
                            disabled={lineItems.length <= 1}
                            className="size-11 sm:size-9 p-0 text-zinc-400 hover:text-red-600 disabled:opacity-30 touch-manipulation"
                            title="Remove line item"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Tax & Compliance Configurations */}
          <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                GST & TDS Tax Rates
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500">
                Configure applicable Goods & Services Tax and Income Tax TDS deductions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* GST Rate */}
                <div className="space-y-1.5">
                  <Label htmlFor="gst_rate" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    GST Rate
                  </Label>
                  <select
                    id="gst_rate"
                    value={gstRate}
                    onChange={(e) => setGstRate(parseFloat(e.target.value))}
                    className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-2xs focus:outline-hidden touch-manipulation"
                  >
                    <option value="18">18% (Standard Creator Services)</option>
                    <option value="0">0% (GST Exempt / Unregistered)</option>
                    <option value="12">12%</option>
                    <option value="5">5%</option>
                  </select>
                  <span className="text-[11px] text-zinc-400 block">
                    {hasGstin ? `GSTIN: ${creatorProfile.gstin}` : 'No GSTIN on profile (0% exempt)'}
                  </span>
                </div>

                {/* Supply Type */}
                <div className="space-y-1.5">
                  <Label htmlFor="supply_type" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Supply Region
                  </Label>
                  <select
                    id="supply_type"
                    value={isIntraState ? 'intra' : 'inter'}
                    onChange={(e) => setIsIntraState(e.target.value === 'intra')}
                    className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-2xs focus:outline-hidden touch-manipulation"
                  >
                    <option value="inter">Inter-State (IGST 18%)</option>
                    <option value="intra">Intra-State (CGST 9% + SGST 9%)</option>
                  </select>
                  <span className="text-[11px] text-zinc-400 block">
                    {isIntraState ? 'Creator & Sponsor in same state' : 'Creator & Sponsor in different states'}
                  </span>
                </div>

                {/* TDS Rate */}
                <div className="space-y-1.5">
                  <Label htmlFor="tds_rate" className="text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center justify-between">
                    <span>TDS Deduction</span>
                    <span title="Section 194J applies to professional influencer contracts">
                      <HelpCircle className="size-3 text-zinc-400" />
                    </span>
                  </Label>
                  <select
                    id="tds_rate"
                    value={tdsRate}
                    onChange={(e) => setTdsRate(parseFloat(e.target.value))}
                    className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-2xs focus:outline-hidden touch-manipulation"
                  >
                    <option value="10">10% (Section 194J - Professional Services)</option>
                    <option value="1">1% (Section 194C - Individual Contractor)</option>
                    <option value="2">2% (Section 194C - Corporate Contractor)</option>
                    <option value="0">0% (No TDS)</option>
                  </select>
                  <span className="text-[11px] text-zinc-400 block">
                    TDS is deducted on taxable subtotal (CBDT rule)
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Live Tax Breakdown & Summary (1 Col) */}
        <div className="space-y-6">
          <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs sticky top-20">
            <CardHeader className="pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <CardTitle className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
                Live Invoice Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="space-y-2 text-xs">
                {/* Taxable Subtotal */}
                <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Taxable Subtotal</span>
                  <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                    {formatINR(totals.subtotal_paise)}
                  </span>
                </div>

                {/* GST */}
                {totals.gst_rate > 0 ? (
                  totals.is_intra_state ? (
                    <>
                      <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                        <span>CGST (9%)</span>
                        <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                          {formatINR(totals.cgst_paise)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                        <span>SGST (9%)</span>
                        <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                          {formatINR(totals.sgst_paise)}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                      <span>IGST ({totals.gst_rate}%)</span>
                      <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                        {formatINR(totals.igst_paise)}
                      </span>
                    </div>
                  )
                ) : (
                  <div className="flex items-center justify-between text-zinc-400 text-[11px]">
                    <span>GST (0% Exempt)</span>
                    <span className="font-mono">₹0</span>
                  </div>
                )}

                {/* Total Invoiced */}
                <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between font-bold text-sm">
                  <span className="text-zinc-900 dark:text-zinc-100">Total Invoice Amount</span>
                  <span className="font-mono text-zinc-900 dark:text-zinc-100">
                    {formatINR(totals.total_paise)}
                  </span>
                </div>

                {/* TDS Deduction Notice */}
                {totals.tds_rate > 0 && (
                  <div className="pt-2 text-xs border-t border-dashed border-zinc-200 dark:border-zinc-800 space-y-1">
                    <div className="flex items-center justify-between text-amber-700 dark:text-amber-400">
                      <span>Estimated TDS ({totals.tds_rate}%)</span>
                      <span className="font-mono font-medium">
                        - {formatINR(totals.tds_paise)}
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-400">
                      Brand deposits TDS to your PAN ({creatorProfile.pan || 'PAN'}).
                    </p>

                    <div className="pt-1 flex items-center justify-between font-bold text-xs text-emerald-600 dark:text-emerald-400">
                      <span>Expected Bank Payout</span>
                      <span className="font-mono">
                        {formatINR(totals.expected_payout_paise)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* UPI Payout Preview */}
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                  <QrCode className="size-3.5 text-zinc-500" />
                  <span>Instant UPI Settlement</span>
                </div>
                <p className="text-[11px] text-zinc-500 font-mono">
                  UPI ID: {creatorProfile.upi_id}
                </p>
                <p className="text-[10px] text-zinc-400">
                  Scannable QR code and mobile intent will be printed on the invoice.
                </p>
              </div>

              {/* Submit CTA */}
              <div className="pt-2 space-y-2">
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-xs min-h-[44px] sm:min-h-9 touch-manipulation"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin mr-1.5" />
                      Generating Invoice...
                    </>
                  ) : (
                    'Generate & View Invoice'
                  )}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => router.back()}
                  className="w-full text-xs text-zinc-500 min-h-[44px] sm:min-h-8 touch-manipulation"
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Sticky Mobile Summary & Action Bar (< lg) */}
      <div className="lg:hidden fixed bottom-16 sm:bottom-0 inset-x-0 z-30 bg-background/95 backdrop-blur-md border-t border-border px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shadow-lg">
        <div className="flex items-center justify-between gap-3 max-w-7xl mx-auto">
          <div>
            <span className="text-[10px] text-muted-foreground uppercase font-mono block">
              Total Amount
            </span>
            <span className="font-mono font-bold text-base text-foreground">
              {formatINR(totals.total_paise)}
            </span>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="min-h-[44px] px-5 text-sm font-semibold bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-sm touch-manipulation"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin mr-1.5" />
                Generating...
              </>
            ) : (
              'Generate Invoice'
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
