import 'server-only';
import { conductor } from '../client';
import { logger } from '@/lib/logger';

export interface MilestoneReminderWorkflowInput {
  dealId: string;
  milestoneId: string;
  recipientName: string;
  recipientEmail: string;
  amountPaise: number;
  dueDate: string;
  daysDiff: number;
  channel: 'email' | 'whatsapp' | 'email_whatsapp';
  invoiceNumber?: string | null;
}

/**
 * Triggers a milestone reminder workflow in Conductor OSS / Orkes Cloud.
 *
 * Runs asynchronously and fails safe: if Conductor is unconfigured or returns an error,
 * PayTrail logs the telemetry without breaking local cron or email delivery.
 */
export async function triggerMilestoneReminderWorkflow(
  input: MilestoneReminderWorkflowInput
): Promise<{ success: boolean; workflowId?: string; error?: string }> {
  if (!conductor.isConfigured()) {
    return { success: false, error: 'Conductor is not configured' };
  }

  try {
    const result = await conductor.startWorkflow({
      name: 'paytrail_milestone_reminder_flow',
      version: 1,
      input: {
        dealId: input.dealId,
        milestoneId: input.milestoneId,
        recipientName: input.recipientName,
        recipientEmail: input.recipientEmail,
        amountINR: Math.round(input.amountPaise / 100),
        dueDate: input.dueDate,
        daysDiff: input.daysDiff,
        channel: input.channel,
        invoiceNumber: input.invoiceNumber || 'N/A',
      },
      correlationId: `deal_${input.dealId}_ms_${input.milestoneId}`,
      priority: input.daysDiff >= 0 ? 1 : 2, // Overdue reminders get higher priority
    });

    if (result.success && result.data?.workflowId) {
      logger.info('[Conductor Workflow] Dispatched payment reminder workflow', {
        workflowId: result.data.workflowId,
        milestoneId: input.milestoneId,
      });
      return { success: true, workflowId: result.data.workflowId };
    }

    logger.warn('[Conductor Workflow] Workflow trigger skipped or returned non-success', {
      error: result.error,
    });
    return { success: false, error: result.error };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.warn('[Conductor Workflow] Failed to dispatch workflow to Conductor', { error: msg });
    return { success: false, error: msg };
  }
}
