'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { recordPaymentAction } from '@/app/(dashboard)/deals/[id]/payments/actions';
import { PAYMENT_METHODS } from '@/lib/validations/payment';
import { formatINR, paiseToRupees } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, CheckCircle2 } from 'lucide-react';

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  milestone: {
    id: string;
    deal_id: string;
    label: string;
    custom_label: string | null;
    amount_paise: number;
    paid_amount_paise: number;
    due_date: string;
  };
  campaignName?: string;
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  milestone,
  campaignName,
}: RecordPaymentDialogProps) {
  const router = useRouter();

  const remainingPaise = Math.max(0, milestone.amount_paise - milestone.paid_amount_paise);
  const remainingRupees = paiseToRupees(remainingPaise);

  const [amountRupees, setAmountRupees] = useState(remainingRupees.toString());
  const [paidOn, setPaidOn] = useState(new Date().toISOString().split('T')[0]);
  const [method, setMethod] = useState('bank_transfer');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stageDisplayName =
    milestone.label === 'custom'
      ? milestone.custom_label || 'Custom Milestone'
      : milestone.label.replace(/_/g, ' ').toUpperCase();

  const handleFillFull = () => {
    setAmountRupees(remainingRupees.toString());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const formData = new FormData();
    formData.append('milestoneId', milestone.id);
    formData.append('dealId', milestone.deal_id);
    formData.append('amountRupees', amountRupees);
    formData.append('paidOn', paidOn);
    formData.append('method', method);
    formData.append('reference', reference);
    formData.append('notes', notes);

    const result = await recordPaymentAction(formData);

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
    } else {
      onOpenChange(false);
      router.refresh();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald-600" />
            Record Payment Received
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">
            Log an incoming settlement for <strong className="text-zinc-800 dark:text-zinc-200">{stageDisplayName}</strong>
            {campaignName ? ` • ${campaignName}` : ''}.
          </DialogDescription>
        </DialogHeader>

        {/* Milestone balance breakdown */}
        <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-100 dark:border-zinc-800 grid grid-cols-3 gap-2 text-center text-xs">
          <div>
            <span className="text-[10px] text-zinc-400 uppercase font-mono block">Stage Amount</span>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-mono">
              {formatINR(milestone.amount_paise)}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-zinc-400 uppercase font-mono block">Collected</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 font-mono">
              {formatINR(milestone.paid_amount_paise)}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-zinc-400 uppercase font-mono block">Balance Due</span>
            <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-mono">
              {formatINR(remainingPaise)}
            </span>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="py-2 text-xs">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 py-1">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="pay-amount" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Amount Received (INR) <span className="text-red-500">*</span>
              </Label>
              <button
                type="button"
                onClick={handleFillFull}
                className="text-[11px] text-emerald-600 hover:text-emerald-700 font-medium underline"
              >
                Pay Full Balance ({formatINR(remainingPaise)})
              </button>
            </div>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs text-zinc-400">
                ₹
              </span>
              <Input
                id="pay-amount"
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
                className="h-11 md:h-9 pl-7 text-base md:text-xs font-mono touch-manipulation"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pay-method" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Payment Channel <span className="text-red-500">*</span>
              </Label>
              <select
                id="pay-method"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full h-11 md:h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-base md:text-xs text-zinc-900 dark:text-zinc-100 shadow-2xs focus:outline-hidden touch-manipulation"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-date" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Settlement Date <span className="text-red-500">*</span>
              </Label>
              <Input
                id="pay-date"
                type="date"
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
                required
                className="h-11 md:h-9 text-base md:text-xs font-mono touch-manipulation"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-ref" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              UTR Number / Bank Reference (Optional)
            </Label>
            <Input
              id="pay-ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. UTR #3289194204 or UPI/AXIS/4829104"
              className="h-11 md:h-9 text-base md:text-xs font-mono touch-manipulation"
            />
            <p className="text-[10px] text-zinc-400">
              Printed on reconciliation receipts and helpful for tax audit proof.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-notes" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Notes (Optional)
            </Label>
            <Input
              id="pay-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Received via GPay, TDS 10% deducted by brand"
              className="h-11 md:h-9 text-base md:text-xs touch-manipulation"
            />
          </div>

          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium touch-manipulation"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-8 px-4 text-sm sm:text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs touch-manipulation"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  Recording...
                </>
              ) : (
                'Save Payment Record'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
