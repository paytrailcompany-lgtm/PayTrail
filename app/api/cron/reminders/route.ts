import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import {
  DEFAULT_REMINDER_STEPS,
  shouldTriggerReminder,
  selectBestContact,
  getDaysDiff,
  type EngineMilestone,
  type EngineContact,
  type SentReminderRecord,
} from '@/lib/reminder-engine';
import { sendReminderEmail } from '@/lib/resend';
import { decryptBankDetails } from '@/lib/security/encryption';
import { sendSecurityAlert } from '@/lib/security/alerts';
import type { Database } from '@/lib/types/database';

export const dynamic = 'force-dynamic';

/**
 * Scheduled Cron Worker for PayTrail automated reminders
 * Invoked by Vercel Cron or external scheduler
 */
export async function GET(request: NextRequest) {
  return handleCronRun(request);
}

export async function POST(request: NextRequest) {
  return handleCronRun(request);
}

async function handleCronRun(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('Authorization');

  // Verify Bearer token - FAIL CLOSED: reject immediately if CRON_SECRET is not set or token mismatch
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { error: 'Unauthorized: Missing or invalid cron authentication secret' },
      { status: 401 }
    );
  }

  // Use privileged service role client with server-only protection
  let supabase: ReturnType<typeof createServiceClient>;
  try {
    supabase = createServiceClient();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Service role client initialization failed' },
      { status: 500 }
    );
  }

  const today = new Date().toISOString().split('T')[0];
  let evaluated = 0;
  let sent = 0;
  let skipped = 0;
  const errors: string[] = [];

  try {
    // 1. Fetch active, unsettled milestones
    const { data: milestonesData, error: milestonesError } = await supabase
      .from('milestones')
      .select(`
        id,
        deal_id,
        label,
        custom_label,
        amount_paise,
        paid_amount_paise,
        due_date,
        status,
        deals (
          id,
          user_id,
          brand_id,
          campaign_name,
          deliverables,
          status,
          profiles (
            full_name,
            business_name,
            upi_id,
            bank_details
          )
        )
      `)
      .not('status', 'in', '("paid","disputed")');

    if (milestonesError) {
      return NextResponse.json(
        { error: `Database error querying milestones: ${milestonesError.message}` },
        { status: 500 }
      );
    }

    interface ProfileRecord {
      full_name: string;
      business_name: string;
      upi_id: string;
      bank_details?: {
        account_number?: string;
        ifsc?: string;
        bank_name?: string;
        beneficiary_name?: string;
      } | null;
    }

    interface DealRecord {
      id: string;
      user_id: string;
      brand_id: string;
      campaign_name: string;
      deliverables: string;
      status: string;
      profiles: ProfileRecord | null;
    }

    interface MilestoneRecord {
      id: string;
      deal_id: string;
      label: string;
      custom_label: string | null;
      amount_paise: number;
      paid_amount_paise: number;
      due_date: string;
      status: string;
      deals: DealRecord | null;
    }

    const milestones = (milestonesData || []) as unknown as MilestoneRecord[];
    evaluated = milestones.length;

    // 2. Fetch all existing sent reminders for these milestones to ensure idempotency
    const milestoneIds = milestones.map((m) => m.id);
    let existingReminders: SentReminderRecord[] = [];

    if (milestoneIds.length > 0) {
      const { data: remData } = await supabase
        .from('reminders')
        .select('id, milestone_id, contact_id, scheduled_for, sent_at, status, template')
        .in('milestone_id', milestoneIds)
        .eq('status', 'sent');

      existingReminders = (remData || []) as SentReminderRecord[];
    }

    // 3. Evaluate each milestone against the default reminder schedule
    for (const m of milestones) {
      const deal = m.deals;
      if (!deal || deal.status === 'paid' || deal.status === 'disputed') {
        skipped += 1;
        continue;
      }

      const creator = deal.profiles;
      const engineMilestone: EngineMilestone = {
        id: m.id,
        deal_id: m.deal_id,
        label: m.label,
        custom_label: m.custom_label,
        amount_paise: m.amount_paise,
        paid_amount_paise: m.paid_amount_paise,
        due_date: m.due_date,
        status: m.status,
      };

      // Check each step in schedule
      for (const step of DEFAULT_REMINDER_STEPS) {
        const check = shouldTriggerReminder({
          milestone: engineMilestone,
          dealStatus: deal.status,
          today,
          step,
          existingReminders,
        });

        if (!check.shouldTrigger) {
          continue;
        }

        // Fetch brand contacts for this deal
        const { data: contactsData } = await supabase
          .from('contacts')
          .select('id, brand_id, name, role, email, phone')
          .eq('brand_id', deal.brand_id)
          .eq('user_id', deal.user_id);

        const contacts = (contactsData || []) as EngineContact[];
        const recipient = selectBestContact(contacts);

        if (!recipient) {
          errors.push(
            `Milestone ${m.id} (${deal.campaign_name}): No valid brand contact found. Reminder skipped.`
          );
          skipped += 1;
          continue;
        }

        // Check for invoice reference
        const { data: invoice } = await supabase
          .from('invoices')
          .select('id, invoice_number, total_paise')
          .eq('deal_id', deal.id)
          .or(`milestone_id.eq.${m.id},milestone_id.is.null`)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const daysDiff = getDaysDiff(today, m.due_date);

        // Dispatch email
        const sendResult = await sendReminderEmail({
          recipient: {
            name: recipient.name,
            email: recipient.email,
            role: recipient.role,
          },
          creator: {
            full_name: creator?.full_name || 'Creator',
            business_name: creator?.business_name || 'Creator Studio',
            upi_id: creator?.upi_id || '',
            bank_details: decryptBankDetails(creator?.bank_details),
          },
          deal: {
            id: deal.id,
            campaign_name: deal.campaign_name,
            deliverables: deal.deliverables,
          },
          milestone: {
            id: m.id,
            label: m.label,
            custom_label: m.custom_label,
            amount_paise: m.amount_paise,
            due_date: m.due_date,
            daysDiff,
          },
          invoice: invoice || null,
          offsetDays: step.offset_days,
        });

        // Record reminder log
        await supabase.from('reminders').insert({
          user_id: deal.user_id,
          milestone_id: m.id,
          contact_id: recipient.id,
          channel: 'email',
          template: step.template_id,
          scheduled_for: today,
          sent_at: sendResult.success ? new Date().toISOString() : null,
          status: sendResult.success ? 'sent' : 'failed',
          error: sendResult.error || null,
        });

        if (sendResult.success) {
          sent += 1;
          // Add to in-memory list to prevent duplicate in same batch run
          existingReminders.push({
            id: `batch-${Date.now()}`,
            milestone_id: m.id,
            contact_id: recipient.id,
            scheduled_for: today,
            sent_at: new Date().toISOString(),
            status: 'sent',
            template: step.template_id,
          });
        } else {
          errors.push(`Failed sending reminder for milestone ${m.id}: ${sendResult.error}`);
        }
      }
    }

    if (errors.length > 0) {
      await sendSecurityAlert({
        type: 'JOB_FAILURE',
        severity: 'MEDIUM',
        source: 'reminder_cron_worker',
        details: { evaluated, sent, errorCount: errors.length, sampleErrors: errors.slice(0, 3) },
      });
    }

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      evaluated,
      sent,
      skipped,
      errorsCount: errors.length,
      errors: errors.slice(0, 5), // Cap logged errors in response
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown cron error';
    await sendSecurityAlert({
      type: 'JOB_FAILURE',
      severity: 'HIGH',
      source: 'reminder_cron_worker',
      details: { error: message },
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
