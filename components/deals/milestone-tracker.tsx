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
}

interface MilestoneTrackerProps {
  milestones: MilestoneTrackerItem[];
  dealId: string;
  campaignName: string;
  recipientContact?: {
    name: string;
    email: string;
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Calendar className="size-3 text-muted-foreground" />
                      Due {formatDate(m.due_date)}
                    </span>

                    {m.paid_at && (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-mono text-[11px] font-semibold">
                        <CheckCircle2 className="size-3" />
                        Settled {formatDate(m.paid_at)} · Your money, on its way
                      </span>
                    )}
                  </div>
                </div>

                {/* Amount breakdown */}
                <div className="flex items-center justify-between sm:justify-end gap-5 text-right">
                  <div>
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
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isFullyPaid && !isDisputed && (
                      <Button
                        type="button"
                        variant="brand"
                        size="sm"
                        onClick={() => {
                          setSelectedMilestone(m);
                          setPaymentDialogOpen(true);
                        }}
                        className="font-semibold gap-1 text-xs px-2.5"
                      >
                        <CreditCard className="size-3 mr-0.5" />
                        Record Payment
                      </Button>
                    )}

                    <Link
                      href={`/invoices/new?dealId=${dealId}&milestoneId=${m.id}`}
                      className="h-8 px-2.5 rounded-lg border-2 border-border hover:border-foreground/40 bg-card hover:bg-secondary text-foreground inline-flex items-center gap-1 text-xs font-semibold shadow-xs"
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
                        className="text-xs px-2.5 font-semibold"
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
                        className="h-8 px-2 text-xs font-medium text-orange-700 dark:text-orange-300 border-orange-200 hover:bg-orange-50 dark:hover:bg-orange-950/50"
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
                          className="h-8 px-2 text-xs text-muted-foreground hover:text-orange-600"
                          title="Flag this milestone as disputed (stops auto-reminders)"
                        >
                          <AlertTriangle className="size-3" />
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
