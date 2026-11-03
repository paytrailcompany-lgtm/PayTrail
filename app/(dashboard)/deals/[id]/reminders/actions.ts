'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import {
  selectBestContact,
  getDaysDiff,
  type EngineContact,
} from '@/lib/reminder-engine';
import { sendReminderEmail } from '@/lib/resend';
import { decryptBankDetails } from '@/lib/security/encryption';
import { rateLimitReminders } from '@/lib/security/ratelimit';

export interface ReminderActionResult {
  success?: boolean;
  message?: string;
  error?: string;
}

/**
 * Triggers a manual payment follow-up or overdue notice for a milestone
 */
export async function sendManualReminderAction(
  milestoneId: string,
  dealId: string
): Promise<ReminderActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required. Please log in.' };
  }

  // Rate Limiting on Follow-up Dispatches
  const rateLimit = await rateLimitReminders(user.id);
  if (!rateLimit.success) {
    return {
      error: 'Reminder dispatch limit reached. Please wait a minute before triggering more follow-ups.',
    };
  }

  // 1. Fetch milestone and deal verifying ownership
  const { data: deal, error: dealError } = await supabase
    .from('deals')
    .select('id, brand_id, campaign_name, deliverables, status')
    .eq('id', dealId)
    .eq('user_id', user.id)
    .single();

  if (dealError || !deal) {
    return { error: 'Deal not found or you do not have permission to access it.' };
  }

  const { data: milestone, error: milestoneError } = await supabase
    .from('milestones')
    .select('id, label, custom_label, amount_paise, paid_amount_paise, due_date, status')
    .eq('id', milestoneId)
    .eq('deal_id', deal.id)
    .single();

  if (milestoneError || !milestone) {
    return { error: 'Milestone not found.' };
  }

  // Check paid status
  if (milestone.status === 'paid' || milestone.paid_amount_paise >= milestone.amount_paise) {
    return { error: 'This milestone has already been paid in full. No reminder needed.' };
  }

  // Check dispute status
  if (milestone.status === 'disputed' || deal.status === 'disputed') {
    return {
      error: 'This milestone is marked as disputed. Reminders are paused until the dispute is resolved.',
    };
  }

  // 2. Fetch creator profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name, upi_id, bank_details')
    .eq('id', user.id)
    .single();

  if (!profile) {
    return { error: 'Creator profile not found.' };
  }

  // 3. Fetch brand contacts
  const { data: contactsData } = await supabase
    .from('contacts')
    .select('id, brand_id, name, role, email, phone')
    .eq('brand_id', deal.brand_id)
    .eq('user_id', user.id);

  const contacts = (contactsData || []) as EngineContact[];
  const recipientContact = selectBestContact(contacts);

  if (!recipientContact) {
    return {
      error:
        'No brand contact with a valid email was found for this sponsor. Please add a finance contact to route reminders.',
    };
  }

  // 4. Fetch invoice if exists
  const { data: invoice } = await supabase
    .from('invoices')
    .select('id, invoice_number, total_paise')
    .eq('deal_id', deal.id)
    .or(`milestone_id.eq.${milestone.id},milestone_id.is.null`)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const today = new Date().toISOString().split('T')[0];
  const daysDiff = getDaysDiff(today, milestone.due_date);

  // 5. Send transactional email
  const sendResult = await sendReminderEmail({
    recipient: {
      name: recipientContact.name,
      email: recipientContact.email,
      role: recipientContact.role,
    },
    creator: {
      full_name: profile.full_name,
      business_name: profile.business_name,
      email: user.email,
      upi_id: profile.upi_id,
      bank_details: decryptBankDetails(profile.bank_details),
    },
    deal: {
      id: deal.id,
      campaign_name: deal.campaign_name,
      deliverables: deal.deliverables,
    },
    milestone: {
      id: milestone.id,
      label: milestone.label,
      custom_label: milestone.custom_label,
      amount_paise: milestone.amount_paise,
      due_date: milestone.due_date,
      daysDiff,
    },
    invoice: invoice || null,
    offsetDays: daysDiff,
  });

  // 6. Record audit entry in `reminders` table
  await supabase.from('reminders').insert({
    user_id: user.id,
    milestone_id: milestone.id,
    contact_id: recipientContact.id,
    channel: 'email',
    template: daysDiff > 0 ? 'manual_overdue' : 'manual_followup',
    scheduled_for: today,
    sent_at: sendResult.success ? new Date().toISOString() : null,
    status: sendResult.success ? 'sent' : 'failed',
    error: sendResult.error || null,
  });

  if (!sendResult.success) {
    return { error: `Failed to dispatch reminder email: ${sendResult.error}` };
  }

  revalidatePath(`/deals/${deal.id}`);
  revalidatePath('/dashboard');

  const roleLabel = recipientContact.role === 'finance' ? 'Finance Desk' : recipientContact.role;
  return {
    success: true,
    message: `Reminder sent to ${recipientContact.name} (${roleLabel}: ${recipientContact.email})${sendResult.mock ? ' [Simulated in Dev]' : ''}.`,
  };
}
