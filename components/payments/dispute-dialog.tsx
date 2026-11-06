'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  markMilestoneDisputedAction,
  resolveDisputeAction,
} from '@/app/(dashboard)/deals/[id]/payments/actions';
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
import { AlertTriangle, Loader2, CheckCircle2 } from 'lucide-react';

interface DisputeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  milestoneId: string;
  dealId: string;
  isDisputed: boolean;
  stageName: string;
}

export function DisputeDialog({
  open,
  onOpenChange,
  milestoneId,
  dealId,
  isDisputed,
  stageName,
}: DisputeDialogProps) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFlagDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const formData = new FormData();
    formData.append('milestoneId', milestoneId);
    formData.append('dealId', dealId);
    formData.append('reason', reason);

    const result = await markMilestoneDisputedAction(formData);

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
    } else {
      onOpenChange(false);
      router.refresh();
    }
  };

  const handleResolveDispute = async () => {
    setIsSubmitting(true);
    setError(null);

    const result = await resolveDisputeAction(milestoneId, dealId);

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
          <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400">
            <AlertTriangle className="size-5" />
            <DialogTitle className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {isDisputed ? 'Resolve Payment Dispute' : 'Flag Milestone Dispute'}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-zinc-500 pt-1">
            {isDisputed
              ? `Restore ${stageName} to regular status and resume automated payment tracking.`
              : `Flag an issue with ${stageName}. Automated follow-up reminder emails will be paused immediately while in dispute.`}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive" className="py-2 text-xs">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {isDisputed ? (
          <div className="space-y-4 py-2">
            <div className="p-3 rounded-lg bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 text-xs text-orange-800 dark:text-orange-300">
              This milestone is currently paused. Resolving the dispute will recalculate its status (pending, overdue, or paid) based on agreed due dates and payment records.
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
                type="button"
                size="sm"
                disabled={isSubmitting}
                onClick={handleResolveDispute}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs touch-manipulation"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    Resolving...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-1.5 size-3.5" />
                    Resolve Dispute & Resume Reminders
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleFlagDispute} className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="dispute-reason" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Reason for Dispute <span className="text-red-500">*</span>
              </Label>
              <Input
                id="dispute-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Brand requesting additional revisions not in contract scope"
                required
                className="h-11 md:h-9 text-base md:text-xs touch-manipulation"
              />
              <p className="text-[10px] text-zinc-400">
                Kept as an internal note on the deal. Automated chase reminders will freeze until resolved.
              </p>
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
                className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs font-medium bg-orange-600 hover:bg-orange-700 text-white shadow-xs touch-manipulation"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    Flagging...
                  </>
                ) : (
                  'Confirm Dispute'
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

