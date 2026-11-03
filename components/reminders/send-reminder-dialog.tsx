'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { sendManualReminderAction } from '@/app/(dashboard)/deals/[id]/reminders/actions';
import { formatINR, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Clock,
  ShieldCheck,
} from 'lucide-react';

interface SendReminderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  milestone: {
    id: string;
    deal_id: string;
    label: string;
    custom_label: string | null;
    amount_paise: number;
    due_date: string;
    daysDiff?: number;
  };
  campaignName: string;
  recipientContact?: {
    name: string;
    email: string;
    role: string;
  } | null;
}

export function SendReminderDialog({
  open,
  onOpenChange,
  milestone,
  campaignName,
  recipientContact,
}: SendReminderDialogProps) {
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const stageName =
    milestone.label === 'custom'
      ? milestone.custom_label || 'Milestone Stage'
      : milestone.label.replace(/_/g, ' ').toUpperCase();

  const handleSend = async () => {
    setError(null);
    setSuccessMessage(null);
    setIsSending(true);

    const result = await sendManualReminderAction(milestone.id, milestone.deal_id);

    setIsSending(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    if (result.success) {
      setSuccessMessage(result.message || 'Payment reminder successfully dispatched.');
      setTimeout(() => {
        onOpenChange(false);
        router.refresh();
      }, 1500);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200 dark:border-blue-900">
              <Send className="size-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                Send Payment Follow-up
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500">
                Dispatch an automated, polite payment reminder email for this stage.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          {error && (
            <Alert variant="destructive" className="border-red-200 dark:border-red-900">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs font-medium">{error}</AlertDescription>
            </Alert>
          )}

          {successMessage && (
            <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
              <AlertDescription className="text-xs font-medium">{successMessage}</AlertDescription>
            </Alert>
          )}

          {/* Milestone Details Card */}
          <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {campaignName}
              </span>
              <span className="font-mono font-bold text-sm text-zinc-900 dark:text-zinc-100">
                {formatINR(milestone.amount_paise)}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-zinc-500">
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3 text-zinc-400" />
                Stage: {stageName}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Calendar className="size-3 text-zinc-400" />
                Due {formatDate(milestone.due_date)}
              </span>
            </div>
          </div>

          {/* Recipient Routing */}
          <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-1.5">
            <span className="text-[10px] uppercase font-mono font-bold text-zinc-400 block">
              Email Recipient (Auto-routed)
            </span>

            {recipientContact ? (
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {recipientContact.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                    {recipientContact.role === 'finance' ? 'Finance Desk' : recipientContact.role}
                  </span>
                </div>
                <div className="font-mono text-zinc-500 text-[11px]">
                  {recipientContact.email}
                </div>
              </div>
            ) : (
              <div className="text-zinc-500 text-[11px] flex items-start gap-1.5">
                <AlertCircle className="size-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  No contact saved for this brand. Reminders will attempt to route to any registered brand manager.
                </span>
              </div>
            )}
          </div>

          {/* Guarantees Note */}
          <div className="text-[11px] text-zinc-400 space-y-1 flex items-start gap-1.5">
            <ShieldCheck className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Emails include your UPI ID, designated bank details, and invoice link. Reminders automatically freeze if the deal is disputed.
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSending}
          >
            Cancel
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleSend}
            disabled={isSending || Boolean(successMessage)}
            className="bg-blue-600 text-white hover:bg-blue-500 shadow-xs"
          >
            {isSending ? (
              <>
                <Loader2 className="size-3.5 animate-spin mr-1.5" />
                Dispatching Email...
              </>
            ) : (
              <>
                <Send className="size-3.5 mr-1.5" />
                Send Follow-up Now
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
