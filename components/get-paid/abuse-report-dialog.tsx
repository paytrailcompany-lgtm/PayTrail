'use client';

import * as React from 'react';
import { useState, useTransition } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { reportLinkPageAbuseAction } from '@/app/u/[handle]/actions';
import { ShieldAlert, CheckCircle2, AlertCircle } from 'lucide-react';

interface AbuseReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  handle: string;
}

export function AbuseReportDialog({
  open,
  onOpenChange,
  handle,
}: AbuseReportDialogProps) {
  const [isPending, startTransition] = useTransition();
  const [reason, setReason] = useState<
    'impersonation' | 'spam' | 'offensive_content' | 'fraud' | 'other'
  >('impersonation');
  const [details, setDetails] = useState('');
  const [status, setStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ type: 'idle' });

    startTransition(async () => {
      const res = await reportLinkPageAbuseAction({
        handle,
        reason,
        details,
      });

      if (res.success) {
        setStatus({
          type: 'success',
          message: res.message || 'Report submitted successfully.',
        });
      } else {
        setStatus({
          type: 'error',
          message: res.error || 'Failed to submit report. Please try again.',
        });
      }
    });
  };

  const handleClose = () => {
    if (!isPending) {
      onOpenChange(false);
      if (status.type === 'success') {
        setStatus({ type: 'idle' });
        setDetails('');
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md p-6 bg-card border-2 border-foreground/15 shadow-hard">
        <DialogHeader className="space-y-1 text-left">
          <div className="size-10 rounded-xl bg-destructive/10 border border-destructive/30 flex items-center justify-center text-destructive mb-2">
            <ShieldAlert className="size-5" />
          </div>
          <DialogTitle className="font-display font-bold text-lg text-foreground">
            Report Profile (@{handle})
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Report intellectual property violation, impersonation, or suspicious behavior.
          </DialogDescription>
        </DialogHeader>

        {status.type === 'success' ? (
          <div className="py-4 space-y-3 text-center">
            <div className="size-12 mx-auto rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-6" />
            </div>
            <p className="text-xs text-muted-foreground">{status.message}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClose}
              className="text-xs font-semibold"
            >
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {status.type === 'error' && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{status.message}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-foreground/80 mb-1">
                Reason for Report *
              </label>
              <select
                value={reason}
                onChange={(e) =>
                  setReason(
                    e.target.value as 'impersonation' | 'spam' | 'offensive_content' | 'fraud' | 'other'
                  )
                }
                className="w-full h-9 px-3 rounded-md border border-input bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-brand"
              >
                <option value="impersonation">Impersonation of Creator or Entity</option>
                <option value="fraud">Fraudulent or False Rate Card</option>
                <option value="spam">Spam / Phishing Link</option>
                <option value="offensive_content">Inappropriate / Offensive Content</option>
                <option value="other">Other Violation</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground/80 mb-1">
                Additional Details (Optional)
              </label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Please share any relevant links or context for our investigation..."
                className="w-full p-2.5 rounded-md border border-input bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-brand font-mono"
              />
            </div>

            <DialogFooter className="pt-2 gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClose}
                disabled={isPending}
                className="text-xs font-semibold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={isPending}
                className="text-xs font-semibold"
              >
                {isPending ? 'Submitting...' : 'Submit Report'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
