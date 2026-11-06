'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  sendManualReminderAction,
  sendManualWhatsAppReminderAction,
} from '@/app/(dashboard)/deals/[id]/reminders/actions';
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
import { Badge } from '@/components/ui/badge';
import {
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Clock,
  ShieldCheck,
  Mail,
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
    whatsapp_enabled?: boolean;
    reminder_channel?: 'email' | 'whatsapp' | 'email_whatsapp';
    daysDiff?: number;
  };
  campaignName: string;
  recipientContact?: {
    name: string;
    email: string;
    phone?: string | null;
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
  const [selectedChannel, setSelectedChannel] = useState<'email' | 'whatsapp' | 'both'>('both');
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

    const messages: string[] = [];
    let hasError = false;

    try {
      // 1. Email dispatch if selected
      if (selectedChannel === 'email' || selectedChannel === 'both') {
        const emailRes = await sendManualReminderAction(milestone.id, milestone.deal_id);
        if (emailRes.error) {
          hasError = true;
          setError(emailRes.error);
        } else if (emailRes.message) {
          messages.push('Email sent');
        }
      }

      // 2. WhatsApp dispatch if selected
      if ((selectedChannel === 'whatsapp' || selectedChannel === 'both') && !hasError) {
        const waRes = await sendManualWhatsAppReminderAction(milestone.id, milestone.deal_id);
        if (waRes.error) {
          if (selectedChannel === 'whatsapp') {
            setError(waRes.error);
            hasError = true;
          } else {
            messages.push(`(WhatsApp skipped: ${waRes.error})`);
          }
        } else if (waRes.message) {
          messages.push('WhatsApp reminder sent');
        }
      }

      if (!hasError) {
        setSuccessMessage(
          messages.length > 0 ? messages.join(' • ') : 'Reminder dispatched successfully.'
        );
        setTimeout(() => {
          onOpenChange(false);
          router.refresh();
        }, 1500);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Dispatch failure');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center border border-emerald-500/20">
              <Send className="size-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                Dispatch Payment Follow-up
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Send an immediate, polite reminder to the brand finance team.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          )}

          {successMessage && (
            <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
              <CheckCircle2 className="size-4" />
              <AlertDescription className="text-xs font-semibold">
                {successMessage}
              </AlertDescription>
            </Alert>
          )}

          {/* Milestone Details Card */}
          <div className="p-3.5 rounded-xl bg-secondary/50 border border-border space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-foreground">{campaignName}</span>
              <span className="font-mono font-bold text-sm text-foreground">
                {formatINR(milestone.amount_paise)}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3 text-muted-foreground" />
                Stage: {stageName}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Calendar className="size-3 text-muted-foreground" />
                Due {formatDate(milestone.due_date)}
              </span>
            </div>
          </div>

          {/* Channel Selector */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-muted-foreground block">
              Sending Channel:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSelectedChannel('both')}
                className={`py-2.5 px-2 min-h-[44px] rounded-lg border text-xs font-semibold flex items-center justify-center sm:flex-col gap-1.5 transition-all touch-manipulation ${
                  selectedChannel === 'both'
                    ? 'border-brand bg-brand/10 text-brand'
                    : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground'
                }`}
              >
                <div className="flex items-center gap-1">
                  <Mail className="size-3.5" />
                  <span>+</span>
                  <svg className="size-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.5 7 9.71C7 10.93 7.89 12.1 8.01 12.27C8.14 12.44 9.76 14.94 12.24 16C12.83 16.26 13.28 16.41 13.65 16.53C14.24 16.72 14.78 16.69 15.2 16.63C15.68 16.56 16.66 16.03 16.87 15.45C17.07 14.87 17.07 14.37 17.01 14.27C16.95 14.17 16.79 14.11 16.55 13.99C16.3 13.86 15.09 13.27 14.86 13.19C14.64 13.1 14.47 13.06 14.31 13.3C14.15 13.55 13.67 14.11 13.53 14.27C13.38 14.44 13.24 14.46 13 14.34C12.75 14.21 11.97 13.96 11.04 13.13C10.32 12.48 9.83 11.68 9.71 11.44C9.59 11.19 9.7 11.06 9.82 10.94C9.93 10.83 10.07 10.65 10.2 10.5C10.32 10.35 10.36 10.25 10.44 10.08C10.53 9.92 10.48 9.77 10.42 9.65C10.36 9.53 9.87 8.33 9.67 7.84C9.47 7.37 9.27 7.43 9.12 7.43C8.97 7.42 8.81 7.42 8.65 7.42C8.61 7.42 8.57 7.37 8.53 7.33Z" />
                  </svg>
                </div>
                <span>Both Channels</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedChannel('whatsapp')}
                className={`py-2.5 px-2 min-h-[44px] rounded-lg border text-xs font-semibold flex items-center justify-center sm:flex-col gap-1.5 transition-all touch-manipulation ${
                  selectedChannel === 'whatsapp'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500'
                    : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground'
                }`}
              >
                <svg className="size-4 fill-current" viewBox="0 0 24 24">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.5 7 9.71C7 10.93 7.89 12.1 8.01 12.27C8.14 12.44 9.76 14.94 12.24 16C12.83 16.26 13.28 16.41 13.65 16.53C14.24 16.72 14.78 16.69 15.2 16.63C15.68 16.56 16.66 16.03 16.87 15.45C17.07 14.87 17.07 14.37 17.01 14.27C16.95 14.17 16.79 14.11 16.55 13.99C16.3 13.86 15.09 13.27 14.86 13.19C14.64 13.1 14.47 13.06 14.31 13.3C14.15 13.55 13.67 14.11 13.53 14.27C13.38 14.44 13.24 14.46 13 14.34C12.75 14.21 11.97 13.96 11.04 13.13C10.32 12.48 9.83 11.68 9.71 11.44C9.59 11.19 9.7 11.06 9.82 10.94C9.93 10.83 10.07 10.65 10.2 10.5C10.32 10.35 10.36 10.25 10.44 10.08C10.53 9.92 10.48 9.77 10.42 9.65C10.36 9.53 9.87 8.33 9.67 7.84C9.47 7.37 9.27 7.43 9.12 7.43C8.97 7.42 8.81 7.42 8.65 7.42C8.61 7.42 8.57 7.37 8.53 7.33Z" />
                </svg>
                <span>WhatsApp Only</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedChannel('email')}
                className={`py-2.5 px-2 min-h-[44px] rounded-lg border text-xs font-semibold flex items-center justify-center sm:flex-col gap-1.5 transition-all touch-manipulation ${
                  selectedChannel === 'email'
                    ? 'border-blue-500 bg-blue-500/10 text-blue-500'
                    : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground'
                }`}
              >
                <Mail className="size-4" />
                <span>Email Only</span>
              </button>
            </div>
          </div>

          {/* Recipient Routing */}
          <div className="p-3.5 rounded-xl border border-border bg-secondary/30 space-y-2">
            <span className="text-[10px] uppercase font-mono font-bold text-muted-foreground block">
              Brand Recipient (Auto-routed)
            </span>

            {recipientContact ? (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-foreground">{recipientContact.name}</span>
                  <Badge variant="outline" className="text-[10px] uppercase font-mono">
                    {recipientContact.role === 'finance' ? 'Finance Desk' : recipientContact.role}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono text-muted-foreground">
                  <span>{recipientContact.email}</span>
                  {recipientContact.phone && (
                    <>
                      <span>•</span>
                      <span className="text-emerald-500">{recipientContact.phone}</span>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-muted-foreground text-[11px] flex items-start gap-1.5">
                <AlertCircle className="size-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  No specific finance contact saved. Reminder will attempt routing to brand manager.
                </span>
              </div>
            )}
          </div>

          {/* Assurance Note */}
          <div className="text-[11px] text-muted-foreground flex items-start gap-1.5">
            <ShieldCheck className="size-3.5 text-emerald-500 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Dispatches use pre-approved Meta utility templates with dynamic milestone details and invoice link.
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSending}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-8 text-sm sm:text-xs touch-manipulation"
          >
            Cancel
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleSend}
            disabled={isSending || Boolean(successMessage)}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-8 bg-brand hover:bg-brand-hover text-white font-bold text-sm sm:text-xs shadow-soft touch-manipulation"
          >
            {isSending ? (
              <>
                <Loader2 className="size-3.5 animate-spin mr-1.5" />
                Dispatching Follow-up...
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
