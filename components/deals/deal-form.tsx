'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createDealAction, updateDealAction } from '@/app/(dashboard)/deals/actions';
import { PAYMENT_TERMS_OPTIONS, DEAL_STATUSES } from '@/lib/validations/deal';
import { formatINR, paiseToRupees } from '@/lib/utils';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, Loader2, Building2, Check } from 'lucide-react';
import Link from 'next/link';

interface BrandOption {
  id: string;
  name: string;
  category: string;
}

export interface DealFormData {
  id?: string;
  brand_id: string;
  campaign_name: string;
  deliverables: string;
  total_amount_paise: number;
  payment_terms_days: number;
  deal_date: string;
  status: string;
  notes: string | null;
}

interface DealFormProps {
  brands: BrandOption[];
  deal?: DealFormData | null;
  defaultBrandId?: string;
}

export function DealForm({ brands, deal, defaultBrandId }: DealFormProps) {
  const router = useRouter();
  const isEditing = !!deal;

  const [brandId, setBrandId] = useState(deal?.brand_id || defaultBrandId || (brands[0]?.id || ''));
  const [campaignName, setCampaignName] = useState(deal?.campaign_name || '');
  const [deliverables, setDeliverables] = useState(deal?.deliverables || '');
  const [amountRupees, setAmountRupees] = useState(
    deal ? paiseToRupees(deal.total_amount_paise).toString() : ''
  );
  const [paymentTermsDays, setPaymentTermsDays] = useState(
    deal ? deal.payment_terms_days.toString() : '30'
  );
  const [dealDate, setDealDate] = useState(
    deal?.deal_date || new Date().toISOString().split('T')[0]
  );
  const [status, setStatus] = useState(deal?.status || 'draft');
  const [notes, setNotes] = useState(deal?.notes || '');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Dynamic preview of amount in Indian format
  const numericAmount = parseFloat(amountRupees);
  const previewAmountFormatted =
    !isNaN(numericAmount) && numericAmount > 0
      ? formatINR(Math.round(numericAmount * 100))
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setFieldErrors({});

    const formData = new FormData();
    formData.append('brandId', brandId);
    formData.append('campaignName', campaignName);
    formData.append('deliverables', deliverables);
    formData.append('amountRupees', amountRupees);
    formData.append('paymentTermsDays', paymentTermsDays);
    formData.append('dealDate', dealDate);
    formData.append('status', status);
    formData.append('notes', notes);

    const result = isEditing
      ? await updateDealAction(deal.id!, formData)
      : await createDealAction(formData);

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      if (result.fieldErrors) {
        setFieldErrors(result.fieldErrors);
      }
    } else {
      router.refresh();
      if (isEditing) {
        router.push(`/deals/${deal.id}`);
      } else if (result.dealId) {
        router.push(`/deals/${result.dealId}`);
      } else {
        router.push('/deals');
      }
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-6">
      <Link
        href={isEditing ? `/deals/${deal.id}` : '/deals'}
        className="inline-flex items-center text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
      >
        <ArrowLeft className="mr-1.5 size-3.5" />
        {isEditing ? 'Back to Deal Details' : 'Back to Deals'}
      </Link>

      <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs bg-white dark:bg-zinc-900">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                {isEditing ? 'Edit Brand Deal' : 'Log New Brand Deal'}
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 mt-1">
                Record agreement terms, deliverables, and commercial value. In Step 4, you can split this into milestones.
              </CardDescription>
            </div>
            {previewAmountFormatted && (
              <div className="sm:text-right">
                <span className="text-[10px] text-zinc-400 uppercase font-mono block">Total Value</span>
                <span className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100 font-mono">
                  {previewAmountFormatted}
                </span>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-6 py-2.5">
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          )}

          {brands.length === 0 ? (
            <div className="p-6 text-center space-y-3 bg-zinc-50 dark:bg-zinc-950 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800">
              <Building2 className="size-8 mx-auto text-zinc-400" />
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                You need at least one brand in your directory before logging a deal.
              </p>
              <Link
                href="/brands"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
              >
                Go to Brand Directory
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Brand & Campaign */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="deal-brand" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Sponsor Brand <span className="text-red-500">*</span>
                    </Label>
                    <Link
                      href="/brands"
                      className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 underline"
                    >
                      + Add new brand
                    </Link>
                  </div>
                  <select
                    id="deal-brand"
                    value={brandId}
                    onChange={(e) => setBrandId(e.target.value)}
                    required
                    className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-1 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-xs focus:outline-hidden focus:ring-1 focus:ring-zinc-400 touch-manipulation"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.category})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.brandId && (
                    <p className="text-xs text-red-600">{fieldErrors.brandId[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="deal-campaign" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Campaign Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="deal-campaign"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    placeholder="e.g. Festive Launch Q4 / Summer Glow"
                    required
                    className="h-11 md:h-9 text-base md:text-xs touch-manipulation"
                  />
                  {fieldErrors.campaignName && (
                    <p className="text-xs text-red-600">{fieldErrors.campaignName[0]}</p>
                  )}
                </div>
              </div>

              {/* Commercial Value & Terms */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="deal-amount" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Total Deal Amount (INR) <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs text-zinc-400">
                      ₹
                    </span>
                    <Input
                      id="deal-amount"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      value={amountRupees}
                      onChange={(e) => setAmountRupees(e.target.value)}
                      placeholder="150000"
                      required
                      className="h-11 md:h-9 text-base md:text-xs pl-7 font-mono touch-manipulation"
                    />
                  </div>
                  {previewAmountFormatted && (
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                      Formatted: {previewAmountFormatted}
                    </p>
                  )}
                  {fieldErrors.amountRupees && (
                    <p className="text-xs text-red-600">{fieldErrors.amountRupees[0]}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="deal-terms" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Payment Terms <span className="text-red-500">*</span>
                  </Label>
                  <select
                    id="deal-terms"
                    value={paymentTermsDays}
                    onChange={(e) => setPaymentTermsDays(e.target.value)}
                    className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-1 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-xs focus:outline-hidden touch-manipulation"
                  >
                    {PAYMENT_TERMS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="deal-date" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Deal Agreement Date <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="deal-date"
                    type="date"
                    value={dealDate}
                    onChange={(e) => setDealDate(e.target.value)}
                    required
                    className="h-11 md:h-9 text-base md:text-xs font-mono touch-manipulation"
                  />
                </div>
              </div>

              {/* Deliverables description */}
              <div className="space-y-1.5">
                <Label htmlFor="deal-deliverables" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Agreed Deliverables <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="deal-deliverables"
                  rows={3}
                  value={deliverables}
                  onChange={(e) => setDeliverables(e.target.value)}
                  placeholder="e.g. 1 Dedicated YouTube Video (10-12 mins) + 2 Instagram 60-second Reels with bio link + 3 Story frames with swipe-up/sticker link."
                  required
                  className="text-base md:text-xs leading-relaxed min-h-[100px] touch-manipulation"
                />
                <p className="text-[11px] text-zinc-500">
                  Detailed deliverables will automatically populate invoice line items in Step 7.
                </p>
                {fieldErrors.deliverables && (
                  <p className="text-xs text-red-600">{fieldErrors.deliverables[0]}</p>
                )}
              </div>

              {/* Status & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="deal-status" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Initial Status
                    </Label>
                    <StatusBadge status={status} />
                  </div>
                  <select
                    id="deal-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-1 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-xs focus:outline-hidden touch-manipulation"
                  >
                    {DEAL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace(/_/g, ' ').toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="deal-notes" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Internal Notes / Contract PO (Optional)
                  </Label>
                  <Input
                    id="deal-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. PO #8492, Agency POC: Rahul, approval via Drive link"
                    className="h-11 md:h-9 text-base md:text-xs touch-manipulation"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 border-t border-zinc-100 dark:border-zinc-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => router.back()}
                  className="w-full sm:w-auto h-11 sm:h-9 text-sm sm:text-xs font-medium touch-manipulation"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto h-11 sm:h-9 px-4 text-sm sm:text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-xs touch-manipulation"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      Saving Deal...
                    </>
                  ) : (
                    <>
                      <Check className="mr-1.5 size-3.5" />
                      {isEditing ? 'Save Deal Changes' : 'Log Brand Deal'}
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
