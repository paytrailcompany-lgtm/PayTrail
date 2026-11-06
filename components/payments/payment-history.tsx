'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deletePaymentAction } from '@/app/(dashboard)/deals/[id]/payments/actions';
import { formatINR, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Trash2,
  Loader2,
  Calendar,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface PaymentItemData {
  id: string;
  milestone_id: string;
  amount_paise: number;
  paid_on: string;
  method: string;
  reference: string | null;
  notes: string | null;
  created_at: string;
  milestoneLabel?: string;
}

interface PaymentHistoryProps {
  payments: PaymentItemData[];
  dealId: string;
}

export function PaymentHistory({ payments, dealId }: PaymentHistoryProps) {
  const router = useRouter();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deletingMilestoneId, setDeletingMilestoneId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const paymentToDelete = payments.find((p) => p.id === deleteId);

  const handleDelete = async () => {
    if (!deleteId || !deletingMilestoneId) return;
    setIsDeleting(true);

    await deletePaymentAction(deleteId, deletingMilestoneId, dealId);

    setIsDeleting(false);
    setDeleteId(null);
    setDeletingMilestoneId(null);
    router.refresh();
  };

  if (!payments || payments.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-zinc-400">
        No payments recorded yet. Click &quot;Record Payment&quot; on any milestone when a sponsor makes a settlement.
      </div>
    );
  }

  return (
    <>
      <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {payments.map((payment) => {
          const methodLabel = payment.method.replace(/_/g, ' ').toUpperCase();

          return (
            <div
              key={payment.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-zinc-900 dark:text-zinc-100 font-mono">
                    {formatINR(payment.amount_paise)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                    {methodLabel}
                  </span>
                  {payment.milestoneLabel && (
                    <span className="text-[11px] text-zinc-400">
                      • {payment.milestoneLabel}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-zinc-500 text-[11px]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="size-3 text-zinc-400" />
                    Paid on {formatDate(payment.paid_on)}
                  </span>

                  {payment.reference && (
                    <span className="font-mono text-zinc-600 dark:text-zinc-400">
                      Ref: {payment.reference}
                    </span>
                  )}

                  {payment.notes && (
                    <span className="italic text-zinc-400">
                      &ldquo;{payment.notes}&rdquo;
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setDeleteId(payment.id);
                    setDeletingMilestoneId(payment.milestone_id);
                  }}
                  className="size-10 sm:size-7 text-zinc-400 hover:text-red-600 touch-manipulation"
                  title="Delete payment record"
                >
                  <Trash2 className="size-4 sm:size-3.5" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-zinc-900">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Delete Payment Record</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 pt-1">
              Are you sure you want to delete this payment of{' '}
              <strong className="text-zinc-800 dark:text-zinc-200">
                {paymentToDelete ? formatINR(paymentToDelete.amount_paise) : ''}
              </strong>
              ? The milestone balance and deal status will be updated accordingly.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteId(null)}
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
              className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium bg-red-600 hover:bg-red-700 text-white touch-manipulation"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Confirm Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
