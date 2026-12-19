'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { uuidSchema } from '@/lib/validations/common';
import {
  selectBestContact,
  selectBestWhatsAppContact,
  getDaysDiff,
  type EngineContact,
} from '@/lib/reminder-engine';
import { sendReminderEmail } from '@/lib/resend';
import { decrypt, safeDecryptBankDetails } from '@/lib/security/encryption';
import {
  rateLimitRemindersDual,
  extractClientIpFromHeaders,
} from '@/lib/security/ratelimit';
import { canAccessWhatsAppBusinessReminders, PRICING_PLANS, normalizePlanId } from '@/lib/plans';
import {
  sendWabaTemplateMessage,
  buildWabaTemplateParameters,
  type WabaTemplateKey,
} from '@/lib/whatsapp/business-client';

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
  await assertNotViewAsReadOnly();
  const mIdValid = uuidSchema.safeParse(milestoneId);
  const dIdValid = uuidSchema.safeParse(dealId);
  if (!mIdValid.success || !dIdValid.success) {
    return { error: 'Invalid Milestone or Deal ID format.' };
  }
  const cleanMilestoneId = mIdValid.data;
  const cleanDealId = dIdValid.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required. Please log in.' };
  }

  // Dual Rate Limiting on Follow-up Dispatches (Per-User: 10/min, Per-IP: 20/min)
  const headerList = await headers();
  const clientIp = extractClientIpFromHeaders(headerList);
  const rateLimit = await rateLimitRemindersDual(user.id, clientIp);
  if (!rateLimit.success) {
    return {
      error: 'Reminder dispatch limit reached. Please wait a minute before triggering more follow-ups.',
    };
  }

  // 1. Fetch milestone and deal verifying ownership
  const { data: deal, error: dealError } = await supabase
    .from('deals')
    .select('id, brand_id, campaign_name, deliverables, status')
    .eq('id', cleanDealId)
    .eq('user_id', user.id)
    .single();

  if (dealError || !deal) {
    return { error: 'Deal not found or you do not have permission to access it.' };
  }

  const { data: milestone, error: milestoneError } = await supabase
    .from('milestones')
    .select('id, label, custom_label, amount_paise, paid_amount_paise, due_date, status')
    .eq('id', cleanMilestoneId)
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
      bank_details: safeDecryptBankDetails(profile.bank_details).value,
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

/**
 * Triggers a manual WhatsApp reminder dispatch for a milestone via Creator's connected WABA
 */
export async function sendManualWhatsAppReminderAction(
  milestoneId: string,
  dealId: string
): Promise<ReminderActionResult> {
  await assertNotViewAsReadOnly();
  const mIdValid = uuidSchema.safeParse(milestoneId);
  const dIdValid = uuidSchema.safeParse(dealId);
  if (!mIdValid.success || !dIdValid.success) {
    return { error: 'Invalid Milestone or Deal ID format.' };
  }
  const cleanMilestoneId = mIdValid.data;
  const cleanDealId = dIdValid.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required. Please log in.' };
  }

  // 1. Dual Rate Limiting on Follow-up Dispatches (Per-User: 10/min, Per-IP: 20/min)
  const headerList = await headers();
  const clientIp = extractClientIpFromHeaders(headerList);
  const rateLimit = await rateLimitRemindersDual(user.id, clientIp);
  if (!rateLimit.success) {
    return {
      error: 'Reminder dispatch limit reached. Please wait a minute before triggering more follow-ups.',
    };
  }

  // 2. Fetch deal and brand
  const { data: deal } = await supabase
    .from('deals')
    .select('id, brand_id, campaign_name, deliverables, status, brands(name)')
    .eq('id', cleanDealId)
    .eq('user_id', user.id)
    .single();

  if (!deal) return { error: 'Deal not found.' };

  // 3. Fetch milestone
  const { data: milestone } = await supabase
    .from('milestones')
    .select('*')
    .eq('id', cleanMilestoneId)
    .eq('deal_id', deal.id)
    .single();

  if (!milestone) return { error: 'Milestone not found.' };

  if (milestone.status === 'paid' || milestone.paid_amount_paise >= milestone.amount_paise) {
    return { error: 'Milestone is already settled in full.' };
  }

  if (milestone.status === 'disputed' || deal.status === 'disputed') {
    return { error: 'Deal is under dispute. Reminders are paused.' };
  }

  // 4. Fetch creator profile & check plan
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name, plan')
    .eq('id', user.id)
    .single();

  if (!canAccessWhatsAppBusinessReminders(profile?.plan)) {
    return {
      error:
        'Official WhatsApp Business reminders are available on Basic & Pro plans. Upgrade your plan to send WhatsApp follow-ups.',
    };
  }

  // Quota enforcement: Verify monthly WhatsApp reminder limit
  const planId = normalizePlanId(profile?.plan);
  const planConfig = PRICING_PLANS[planId];
  const monthlyLimit = planConfig.limits.whatsappBusinessReminders.monthlyLimit;

  if (typeof monthlyLimit === 'number' && monthlyLimit > 0) {
    const now = new Date();
    const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

    const { count: waCount } = await supabase
      .from('whatsapp_reminder_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .neq('status', 'failed')
      .gte('created_at', periodStart);

    if ((waCount ?? 0) >= monthlyLimit) {
      return {
        error: `Monthly WhatsApp reminder limit reached (${waCount}/${monthlyLimit}) for the ${planConfig.name} plan. Upgrade to Pro for 300 reminders/month.`,
      };
    }
  }

  // 5. Fetch WABA connection
  const { data: wabaConn } = await supabase
    .from('creator_waba_connections')
    .select('*')
    .eq('user_id', user.id)
    .eq('connection_status', 'connected')
    .single();

  if (!wabaConn) {
    return {
      error:
        'No active WhatsApp Business Account connected. Please connect your WABA in Settings -> Integrations -> WhatsApp Business.',
    };
  }

  // 6. Fetch contacts & select best consented, non-opted-out WhatsApp contact (finance preferred)
  const { data: contactsData } = await supabase
    .from('contacts')
    .select('id, brand_id, name, role, email, phone, is_opted_out, whatsapp_consent_at')
    .eq('brand_id', deal.brand_id)
    .eq('user_id', user.id);

  const recipient = selectBestWhatsAppContact((contactsData || []) as EngineContact[], {
    requireConsent: true,
  });
  if (!recipient || !recipient.phone) {
    return {
      error:
        'No opted-in brand contact with a valid phone number and WhatsApp consent attestation was found. Confirm WhatsApp consent on the brand contact (email reminders are still available).',
    };
  }

  // 7. Check for invoice
  const { data: invoice } = await supabase
    .from('invoices')
    .select('id, invoice_number')
    .eq('deal_id', deal.id)
    .or(`milestone_id.eq.${milestone.id},milestone_id.is.null`)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const today = new Date().toISOString().split('T')[0];
  const daysDiff = getDaysDiff(today, milestone.due_date);
  const templateKey: WabaTemplateKey =
    daysDiff < 0
      ? 'upcoming_payment'
      : daysDiff === 0
      ? 'payment_due_today'
      : 'overdue_payment';

  const brandName = (deal as { brands?: { name?: string } | null })?.brands?.name || 'Brand Partner';
  const milestoneName = milestone.custom_label || milestone.label;
  const amountFormatted = (milestone.amount_paise / 100).toLocaleString('en-IN');
  const creatorName = profile?.full_name || profile?.business_name || 'Creator';

  const params = buildWabaTemplateParameters(templateKey, {
    brandName,
    milestoneName,
    amountFormatted,
    dueDate: milestone.due_date,
    invoiceNumber: invoice?.invoice_number || 'INV-PENDING',
    creatorName,
  });

  const token = decrypt(wabaConn.encrypted_access_token);
  const sendResult = await sendWabaTemplateMessage({
    phoneNumberId: wabaConn.phone_number_id,
    accessToken: token,
    to: recipient.phone,
    templateName: templateKey,
    bodyParameters: params,
  });

  const idempotencyKey = `rem_wa_manual_${milestone.id}_${Date.now()}`;
  await supabase.from('whatsapp_reminder_logs').insert({
    user_id: user.id,
    deal_id: deal.id,
    milestone_id: milestone.id,
    invoice_id: invoice?.id || null,
    contact_id: recipient.id,
    meta_message_id: sendResult.messageId || null,
    recipient_phone: recipient.phone,
    recipient_name: recipient.name || null,
    brand_name: brandName,
    template_name: templateKey,
    idempotency_key: idempotencyKey,
    status: sendResult.success ? 'sent' : 'failed',
    error_message: sendResult.error || null,
    scheduled_for: today,
    sent_at: sendResult.success ? new Date().toISOString() : null,
  });

  if (!sendResult.success) {
    return { error: `Failed to dispatch WhatsApp reminder: ${sendResult.error}` };
  }

  revalidatePath(`/deals/${deal.id}`);
  return {
    success: true,
    message: `WhatsApp reminder dispatched to ${recipient.name} (${recipient.phone}).`,
  };
}

/**
 * Updates milestone reminder channel preference (Email, WhatsApp, or Email + WhatsApp)
 */
export async function updateMilestoneReminderChannelAction(
  milestoneId: string,
  dealId: string,
  whatsappEnabled: boolean,
  reminderChannel: 'email' | 'whatsapp' | 'email_whatsapp'
): Promise<ReminderActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Unauthorized' };

  const { data: deal } = await supabase
    .from('deals')
    .select('id')
    .eq('id', dealId)
    .eq('user_id', user.id)
    .single();

  if (!deal) return { error: 'Deal not found.' };

  const { error } = await supabase
    .from('milestones')
    .update({
      whatsapp_enabled: whatsappEnabled,
      reminder_channel: reminderChannel,
      updated_at: new Date().toISOString(),
    })
    .eq('id', milestoneId)
    .eq('deal_id', dealId);

  if (error) return { error: 'Failed to update reminder channel.' };

  revalidatePath(`/deals/${dealId}`);
  return { success: true, message: 'Milestone reminder preference updated.' };
}
