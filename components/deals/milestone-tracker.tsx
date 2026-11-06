'use client';

import * as React from 'react';
import { useState } from 'react';
import { StatusBadge } from '@/components/shared/status-badge';
import { RecordPaymentDialog } from '@/components/payments/record-payment-dialog';
import { DisputeDialog } from '@/components/payments/dispute-dialog';
import { SendReminderDialog } from '@/components/reminders/send-reminder-dialog';
import { formatINR, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import {
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Receipt,
  Send,
} from 'lucide-react';

export interface MilestoneTrackerItem {
  id: string;
  deal_id: string;
  label: 'advance' | 'on_posting' | 'on_completion' | 'custom';
  custom_label: string | null;
  amount_paise: number;
  due_date: string;
  status: string;
  paid_amount_paise: number;
  paid_at: string | null;
  whatsapp_enabled?: boolean;
  reminder_channel?: 'email' | 'whatsapp' | 'email_whatsapp';
}

interface MilestoneTrackerProps {
  milestones: MilestoneTrackerItem[];
  dealId: string;
  campaignName: string;
  recipientContact?: {
    name: string;
    email: string;
    phone?: string | null;
    role: string;
  } | null;
}

export function MilestoneTracker({
  milestones,
  dealId,
  campaignName,
  recipientContact,
}: MilestoneTrackerProps) {
  const [selectedMilestone, setSelectedMilestone] = useState<MilestoneTrackerItem | null>(null);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [disputeDialogOpen, setDisputeDialogOpen] = useState(false);
  const [reminderDialogOpen, setReminderDialogOpen] = useState(false);

  if (!milestones || milestones.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-muted-foreground">
        No payment milestones configured yet. Use the Milestone Splitter above to create payment stages.
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {milestones.map((m, index) => {
          const stageName =
            m.label === 'custom'
              ? m.custom_label || 'Custom Milestone'
              : m.label.replace(/_/g, ' ').toUpperCase();

          const remainingPaise = Math.max(0, m.amount_paise - m.paid_amount_paise);
          const percentPaid = Math.min(
            100,
            Math.round((m.paid_amount_paise / m.amount_paise) * 100)
          );
          const isFullyPaid = m.status === 'paid' || m.paid_amount_paise >= m.amount_paise;
          const isDisputed = m.status === 'disputed';

          return (
            <div
              key={m.id}
              className={`p-4 rounded-xl border-2 transition-all ${
                isDisputed
                  ? 'border-orange-300 dark:border-orange-900 bg-orange-50/30 dark:bg-orange-950/20'
                  : m.status === 'overdue'
                  ? 'border-red-300 dark:border-red-900 bg-red-50/30 dark:bg-red-950/20'
                  : isFullyPaid
                  ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50/20 dark:bg-emerald-950/10'
                  : 'border-border bg-card'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Stage Info */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display text-xs font-bold text-foreground">
                      Stage {index + 1}: {stageName}
                    </span>
                    <StatusBadge status={m.status} />
                    {isFullyPaid && (
                      <span className="stamp-badge stamp-paid text-[10px] py-0.5 px-2">
                        PAID
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Calendar className="size-3 text-muted-foreground" />
                      Due {formatDate(m.due_date)}
                    </span>

                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-muted-foreground border border-border/80 rounded-md px-1.5 py-0.5 bg-secondary/40">
                      <svg className="size-2.5 fill-[#25D366]" viewBox="0 0 24 24">
                        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.5 7 9.71C7 10.93 7.89 12.1 8.01 12.27C8.14 12.44 9.76 14.94 12.24 16C12.83 16.26 13.28 16.41 13.65 16.53C14.24 16.72 14.78 16.69 15.2 16.63C15.68 16.56 16.66 16.03 16.87 15.45C17.07 14.87 17.07 14.37 17.01 14.27C16.95 14.17 16.79 14.11 16.55 13.99C16.3 13.86 15.09 13.27 14.86 13.19C14.64 13.1 14.47 13.06 14.31 13.3C14.15 13.55 13.67 14.11 13.53 14.27C13.38 14.44 13.24 14.46 13 14.34C12.75 14.21 11.97 13.96 11.04 13.13C10.32 12.48 9.83 11.68 9.71 11.44C9.59 11.19 9.7 11.06 9.82 10.94C9.93 10.83 10.07 10.65 10.2 10.5C10.32 10.35 10.36 10.25 10.44 10.08C10.53 9.92 10.48 9.77 10.42 9.65C10.36 9.53 9.87 8.33 9.67 7.84C9.47 7.37 9.27 7.43 9.12 7.43C8.97 7.42 8.81 7.42 8.65 7.42C8.61 7.42 8.57 7.37 8.53 7.33Z" />
                      </svg>
                      <span>
                        {m.reminder_channel === 'whatsapp'
                          ? 'WhatsApp'
                          : m.reminder_channel === 'email'
                          ? 'Email'
                          : 'Email + WA'}
                      </span>
                    </span>

                    {m.paid_at && (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-mono text-[11px] font-semibold">
                        <CheckCircle2 className="size-3" />
                        Settled {formatDate(m.paid_at)} · Your money, on its way
                      </span>
                    )}
                  </div>
                </div>

                {/* Amount breakdown and Action Buttons */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between lg:justify-end gap-3 sm:gap-5 border-t sm:border-t-0 pt-2 sm:pt-0 border-border/50">
                  <div className="flex items-center justify-between sm:block text-left sm:text-right">
                    <span className="text-[10px] text-muted-foreground uppercase font-mono block">
                      Collected / Total
                    </span>
                    <div className="text-xs font-bold font-mono">
                      <span className={m.paid_amount_paise > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>
                        {formatINR(m.paid_amount_paise)}
                      </span>
                      <span className="text-muted-foreground"> / </span>
                      <span className="text-foreground">
                        {formatINR(m.amount_paise)}
                      </span>
                    </div>
                    {remainingPaise > 0 && remainingPaise < m.amount_paise && (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-mono block">
                        {formatINR(remainingPaise)} due
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 sm:gap-1.5 shrink-0">
                    {!isFullyPaid && !isDisputed && (
                      <Button
                        type="button"
                        variant="brand"
                        size="sm"
                        onClick={() => {
                          setSelectedMilestone(m);
                          setPaymentDialogOpen(true);
                        }}
                        className="font-semibold gap-1 text-xs px-3 sm:px-2.5 min-h-[38px] sm:min-h-8 touch-manipulation"
                      >
                        <CreditCard className="size-3 mr-0.5" />
                        Record Payment
                      </Button>
                    )}

                    <Link
                      href={`/invoices/new?dealId=${dealId}&milestoneId=${m.id}`}
                      className="min-h-[38px] sm:min-h-8 h-8 px-3 sm:px-2.5 rounded-lg border-2 border-border hover:border-foreground/40 bg-card hover:bg-secondary text-foreground inline-flex items-center gap-1 text-xs font-semibold shadow-xs touch-manipulation"
                      title="Generate GST Invoice for this milestone"
                    >
                      <Receipt className="size-3" />
                      <span>Invoice</span>
                    </Link>

                    {!isFullyPaid && !isDisputed && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedMilestone(m);
                          setReminderDialogOpen(true);
                        }}
                        className="text-xs px-3 sm:px-2.5 font-semibold min-h-[38px] sm:min-h-8 touch-manipulation"
                        title="Dispatch automated payment reminder email to brand finance contact"
                      >
                        <Send className="size-3 mr-1" />
                        <span>Remind</span>
                      </Button>
                    )}

                    {isDisputed ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedMilestone(m);
                          setDisputeDialogOpen(true);
                        }}
                        className="min-h-[38px] sm:min-h-8 h-8 px-3 sm:px-2 text-xs font-medium text-orange-700 dark:text-orange-300 border-orange-200 hover:bg-orange-50 dark:hover:bg-orange-950/50 touch-manipulation"
                      >
                        Resolve Dispute
                      </Button>
                    ) : (
                      !isFullyPaid && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedMilestone(m);
                            setDisputeDialogOpen(true);
                          }}
                          className="min-h-[38px] sm:min-h-8 size-9 sm:size-8 px-2 text-xs text-muted-foreground hover:text-orange-600 touch-manipulation"
                          title="Flag this milestone as disputed (stops auto-reminders)"
                        >
                          <AlertTriangle className="size-3.5 sm:size-3" />
                        </Button>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Progress bar */}
              <div className="mt-3 w-full bg-secondary rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    isFullyPaid ? 'bg-emerald-500' : percentPaid > 0 ? 'bg-teal-500' : 'bg-transparent'
                  }`}
                  style={{ width: `${percentPaid}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {selectedMilestone && (
        <>
          <RecordPaymentDialog
            open={paymentDialogOpen}
            onOpenChange={setPaymentDialogOpen}
            milestone={selectedMilestone}
          />

          <DisputeDialog
            open={disputeDialogOpen}
            onOpenChange={setDisputeDialogOpen}
            milestoneId={selectedMilestone.id}
            dealId={dealId}
            isDisputed={selectedMilestone.status === 'disputed'}
            stageName={
              selectedMilestone.label === 'custom'
                ? selectedMilestone.custom_label || 'Custom Milestone'
                : selectedMilestone.label.replace(/_/g, ' ').toUpperCase()
            }
          />

          <SendReminderDialog
            open={reminderDialogOpen}
            onOpenChange={setReminderDialogOpen}
            milestone={selectedMilestone}
            campaignName={campaignName}
            recipientContact={recipientContact}
          />
        </>
      )}
    </>
  );
}
