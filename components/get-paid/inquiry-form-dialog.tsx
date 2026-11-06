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
import { Input } from '@/components/ui/input';
import { TurnstileWidget } from './turnstile-widget';
import { submitWorkInquiryAction } from '@/app/u/[handle]/actions';
import { CheckCircle2, AlertCircle, Send, Briefcase } from 'lucide-react';

interface InquiryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  creatorHandle: string;
  creatorDisplayName: string;
  prefilledService?: string;
}

export function InquiryFormDialog({
  open,
  onOpenChange,
  creatorHandle,
  creatorDisplayName,
  prefilledService,
}: InquiryFormDialogProps) {
  const [isPending, startTransition] = useTransition();

  const [brandName, setBrandName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [budgetINR, setBudgetINR] = useState<string>('');
  const [message, setMessage] = useState(
    prefilledService
      ? `Hi ${creatorDisplayName},\n\nWe would love to collaborate on the "${prefilledService}" deliverable. `
      : ''
  );
  const [turnstileToken, setTurnstileToken] = useState<string>('');

  const [status, setStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ type: 'idle' });

    if (!turnstileToken) {
      setStatus({
        type: 'error',
        message: 'Please complete the bot protection verification.',
      });
      return;
    }

    startTransition(async () => {
      const res = await submitWorkInquiryAction({
        handle: creatorHandle,
        brandName,
        contactName,
        contactEmail,
        budgetINR: budgetINR ? Number(budgetINR) : undefined,
        message,
        turnstileToken,
      });

      if (res.success) {
        setStatus({
          type: 'success',
          message: res.message || 'Inquiry sent successfully!',
        });
      } else {
        setStatus({
          type: 'error',
          message: res.error || 'Failed to submit inquiry. Please try again.',
        });
      }
    });
  };

  const handleClose = () => {
    if (!isPending) {
      onOpenChange(false);
      // Reset status on close if succeeded
      if (status.type === 'success') {
        setStatus({ type: 'idle' });
        setBrandName('');
        setContactName('');
        setContactEmail('');
        setBudgetINR('');
        setMessage('');
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg p-6 bg-card border-2 border-foreground/15 shadow-hard">
        <DialogHeader className="space-y-1 text-left">
          <div className="size-10 rounded-xl bg-brand/10 border border-brand/30 flex items-center justify-center text-brand mb-2">
            <Briefcase className="size-5" />
          </div>
          <DialogTitle className="font-display font-bold text-xl text-foreground">
            Work with {creatorDisplayName}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Send your sponsorship or campaign proposal directly to the creator. No middleman agency markups.
          </DialogDescription>
        </DialogHeader>

        {status.type === 'success' ? (
          <div className="py-6 space-y-4 text-center">
            <div className="size-14 mx-auto rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-7" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-lg text-foreground">
                Inquiry Sent!
              </h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                {status.message}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClose}
              className="mt-2 font-semibold"
            >
              Done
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Brand / Company Name *
                </label>
                <Input
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Nykaa, Zomato"
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Your Full Name *
                </label>
                <Input
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="e.g. Rohan Varma"
                  className="text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Work Email Address *
                </label>
                <Input
                  required
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="rohan@brand.com"
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground/80 mb-1">
                  Estimated Budget (₹ INR)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={budgetINR}
                  onChange={(e) => setBudgetINR(e.target.value)}
                  placeholder="e.g. 50000"
                  className="text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground/80 mb-1">
                Campaign Brief &amp; Deliverables *
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your campaign goals, platform requirements, and estimated timelines..."
                className="w-full p-2.5 rounded-md border border-input bg-background text-foreground text-xs focus:outline-hidden focus:ring-2 focus:ring-brand font-mono"
              />
            </div>

            {/* Cloudflare Turnstile */}
            <div>
              <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                Security Verification
              </label>
              <TurnstileWidget onVerify={(token) => setTurnstileToken(token)} />
            </div>

            <DialogFooter className="pt-2 gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClose}
                disabled={isPending}
                className="font-semibold text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="brand"
                size="sm"
                disabled={isPending || !turnstileToken}
                className="font-bold text-xs gap-1.5 shadow-hard-orange"
              >
                <Send className="size-3.5" />
                {isPending ? 'Sending Brief...' : 'Send Inquiry'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
