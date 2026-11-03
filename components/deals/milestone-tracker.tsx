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
      <div className="py-6 text-center text-xs text-zinc-400">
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
              className={`p-4 rounded-lg border transition-all ${
                isDisputed
                  ? 'border-orange-200 dark:border-orange-900 bg-orange-50/20 dark:bg-orange-950/20'
                  : m.status === 'overdue'
                  ? 'border-red-200 dark:border-red-900 bg-red-50/20 dark:bg-red-950/20'
                  : isFullyPaid
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/10 dark:bg-emerald-950/10'
                  : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Stage Info */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      Stage {index + 1}: {stageName}
                    </span>
                    <StatusBadge status={m.status} />
                  </div>

                  <div className="flex items-center gap-3 text-xs text-zinc-500">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Calendar className="size-3 text-zinc-400" />
                      Due {formatDate(m.due_date)}
                    </span>

                    {m.paid_at && (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-mono text-[11px]">
                        <CheckCircle2 className="size-3" />
                        Settled {formatDate(m.paid_at)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Amount breakdown */}
                <div className="flex items-center justify-between sm:justify-end gap-6 text-right">
                  <div>
                    <span className="text-[10px] text-zinc-400 uppercase font-mono block">
                      Collected / Total
                    </span>
                    <div className="text-xs font-bold font-mono">
                      <span className={m.paid_amount_paise > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400'}>
                        {formatINR(m.paid_amount_paise)}
                      </span>
                      <span className="text-zinc-400"> / </span>
                      <span className="text-zinc-900 dark:text-zinc-100">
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
                        size="sm"
                        onClick={() => {
                          setSelectedMilestone(m);
                          setPaymentDialogOpen(true);
                        }}
                        className="h-8 px-2.5 text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 shadow-2xs"
                      >
                        <CreditCard className="size-3 mr-1" />
                        Record Payment
                      </Button>
                    )}

                    <Link
                      href={`/invoices/new?dealId=${dealId}&milestoneId=${m.id}`}
                      className="h-8 px-2.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 inline-flex items-center gap-1 text-xs shadow-2xs font-medium"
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
                        className="h-8 px-2.5 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 border-zinc-200 dark:border-zinc-800 shadow-2xs"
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
                          className="h-8 px-2 text-xs text-zinc-400 hover:text-orange-600"
                          title="Flag dispute to pause automated reminders"
                        >
                          <AlertTriangle className="size-3 mr-1" />
                          Dispute
                        </Button>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Progress bar */}
              <div className="mt-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Settlement Progress</span>
                  <span className="font-mono">{percentPaid}% Paid</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isFullyPaid
                        ? 'bg-emerald-600'
                        : isDisputed
                        ? 'bg-orange-500'
                        : m.status === 'overdue'
                        ? 'bg-red-500'
                        : 'bg-teal-500'
                    }`}
                    style={{ width: `${percentPaid}%` }}
                  />
                </div>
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
            campaignName={campaignName}
          />

          <DisputeDialog
            open={disputeDialogOpen}
            onOpenChange={setDisputeDialogOpen}
            milestoneId={selectedMilestone.id}
            dealId={dealId}
            isDisputed={selectedMilestone.status === 'disputed'}
            stageName={
              selectedMilestone.label === 'custom'
                ? selectedMilestone.custom_label || 'Custom Stage'
                : selectedMilestone.label.replace(/_/g, ' ')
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
