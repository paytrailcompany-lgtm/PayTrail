'use server';

import { headers } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/service';
import { getVerifiedAdminContext, assertFreshMfaForSensitiveAction } from '@/lib/security/admin-guard';
import { logAuditEvent } from '@/lib/audit';
import { sendAdminSecurityAlert } from '@/lib/security/admin-alerts';
import { Resend } from 'resend';
import { revalidatePath } from 'next/cache';
import { siteConfig } from '@/lib/site-config';

/**
 * 1. Toggle Emergency Kill Switch (WhatsApp or Reminders)
 * Requires fresh MFA. Instantly pauses automated dispatch system-wide.
 */
export async function toggleKillSwitchAction(
  type: 'whatsapp' | 'reminders',
  armed: boolean
): Promise<{ error?: string; success?: boolean }> {
  const adminCtx = await assertFreshMfaForSensitiveAction();

  const supabase = createServiceClient();
  const updatePayload =
    type === 'whatsapp'
      ? { whatsapp_kill_switch: armed, updated_by: adminCtx.user.id }
      : { reminders_kill_switch: armed, updated_by: adminCtx.user.id };

  const { error } = await supabase
    .from('admin_settings')
    .update(updatePayload)
    .eq('is_singleton', true);

  if (error) {
    return { error: error.message };
  }

  const headerList = await headers();
  const clientIp = headerList.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_kill_switch',
    entityType: 'platform_kill_switch',
    metadata: { switch_type: type, armed },
  });

  await sendAdminSecurityAlert({
    type: armed ? 'ADMIN_KILL_SWITCH_ARMED' : 'ADMIN_KILL_SWITCH_DISARMED',
    severity: 'CRITICAL',
    title: `Emergency Kill Switch ${armed ? 'ARMED (PAUSED)' : 'DISARMED (RESUMED)'}: ${type.toUpperCase()}`,
    ip: clientIp,
    details: { switch_type: type, armed },
  });

  revalidatePath('/admin/whatsapp');
  revalidatePath('/admin/overview');
  return { success: true };
}

/**
 * 2. Save Announcement Banner
 */
export async function saveAnnouncementBannerAction(
  banner: { message: string; targetPlan: string; active: boolean } | null
): Promise<{ error?: string; success?: boolean }> {
  const adminCtx = await getVerifiedAdminContext();

  const supabase = createServiceClient();
  const { error } = await supabase
    .from('admin_settings')
    .update({
      announcement_banner: banner,
      updated_by: adminCtx.user.id,
    })
    .eq('is_singleton', true);

  if (error) {
    return { error: error.message };
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_update_settings',
    entityType: 'announcement_banner',
    metadata: { banner },
  });

  revalidatePath('/admin/announcements');
  return { success: true };
}

/**
 * 3. Toggle Platform Feature Flag
 */
export async function toggleFeatureFlagAction(
  flagName: string,
  enabled: boolean
): Promise<{ error?: string; success?: boolean }> {
  const adminCtx = await getVerifiedAdminContext();

  const supabase = createServiceClient();
  const { data: current } = await supabase
    .from('admin_settings')
    .select('feature_flags')
    .eq('is_singleton', true)
    .single();

  const currentFlags = (current?.feature_flags as Record<string, boolean>) || {};
  const updatedFlags = { ...currentFlags, [flagName]: enabled };

  const { error } = await supabase
    .from('admin_settings')
    .update({
      feature_flags: updatedFlags,
      updated_by: adminCtx.user.id,
    })
    .eq('is_singleton', true);

  if (error) {
    return { error: error.message };
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_update_settings',
    entityType: 'feature_flags',
    metadata: { flagName, enabled },
  });

  revalidatePath('/admin/announcements');
  return { success: true };
}

/**
 * 4. Reply to Customer Support Inquiry
 * Dispatches an email from the owner's configured domain (SUPPORT_REPLY_EMAIL).
 */
export async function replyToSupportInquiryAction(
  inquiryId: string,
  replyText: string
): Promise<{ error?: string; success?: boolean }> {
  if (!replyText || replyText.trim().length < 5) {
    return { error: 'Reply text must be at least 5 characters.' };
  }

  const adminCtx = await getVerifiedAdminContext();
  const supabase = createServiceClient();

  const { data: inquiry, error: fetchErr } = await supabase
    .from('support_inquiries')
    .select('*')
    .eq('id', inquiryId)
    .single();

  if (fetchErr || !inquiry) {
    return { error: 'Support inquiry not found.' };
  }

  // Dispatch email via Resend from configurable domain
  const resendApiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.SUPPORT_REPLY_EMAIL || process.env.RESEND_FROM_EMAIL || 'PayTrail Support <billing@notifications.paytrail.today>';
  const replyToEmail = siteConfig.supportEmail || undefined;

  if (resendApiKey && !resendApiKey.includes('placeholder')) {
    try {
      const resend = new Resend(resendApiKey);
      await resend.emails.send({
        from: fromEmail,
        to: [inquiry.email],
        replyTo: replyToEmail,
        subject: `Re: ${inquiry.subject}`,
        text: `${replyText}\n\n---\n${siteConfig.productName} Creator Support\n${siteConfig.supportEmail}\n${siteConfig.supportHours}`,
      });
    } catch (err) {
      return { error: 'Failed to dispatch reply email through email provider.' };
    }
  }

  // Update inquiry status
  await supabase
    .from('support_inquiries')
    .update({
      status: 'replied',
      reply_notes: replyText,
      replied_at: new Date().toISOString(),
    })
    .eq('id', inquiryId);

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_update_settings',
    entityType: 'support_reply',
    entityId: inquiryId,
    metadata: { recipient: inquiry.email, subject: inquiry.subject },
  });

  revalidatePath('/admin/support');
  return { success: true };
}

/**
 * 5. Moderation: Flag or Unpublish Creator Link Page
 */
export async function moderateLinkPageAction(
  handle: string,
  shouldUnpublish: boolean,
  reason: string
): Promise<{ error?: string; success?: boolean }> {
  const adminCtx = await getVerifiedAdminContext();
  const supabase = createServiceClient();

  const { error } = await supabase
    .from('creator_link_pages')
    .update({
      is_enabled: !shouldUnpublish,
      moderation_flagged: shouldUnpublish,
      moderation_reason: shouldUnpublish ? reason : null,
      moderated_at: new Date().toISOString(),
    })
    .eq('handle', handle);

  if (error) {
    return { error: error.message };
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_unpublish_profile',
    entityType: 'link_page_moderation',
    metadata: { handle, unpublished: shouldUnpublish, reason },
  });

  revalidatePath('/admin/moderation');
  revalidatePath(`/u/${handle}`);
  return { success: true };
}

/**
 * 6. Content Manager: Save or Update Guide
 */
export async function saveStudioGuideAction(guide: {
  id?: string;
  slug: string;
  title: string;
  topic: string;
  summary: string;
  body: string;
  read_time_mins: number;
  tier_required: 'free' | 'basic' | 'pro';
  status: 'draft' | 'published' | 'archived';
  sort_order: number;
}): Promise<{ error?: string; success?: boolean }> {
  const adminCtx = await getVerifiedAdminContext();
  const supabase = createServiceClient();

  if (guide.id) {
    const { error } = await supabase
      .from('studio_guides')
      .update({
        title: guide.title,
        topic: guide.topic,
        summary: guide.summary,
        body: guide.body,
        read_time_mins: guide.read_time_mins,
        tier_required: guide.tier_required,
        status: guide.status,
        sort_order: guide.sort_order,
      })
      .eq('id', guide.id);

    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from('studio_guides').insert({
      slug: guide.slug,
      title: guide.title,
      topic: guide.topic,
      summary: guide.summary,
      body: guide.body,
      read_time_mins: guide.read_time_mins,
      tier_required: guide.tier_required,
      status: guide.status,
      sort_order: guide.sort_order,
    });

    if (error) return { error: error.message };
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_update_settings',
    entityType: 'content_guide',
    metadata: { slug: guide.slug, status: guide.status },
  });

  revalidatePath('/admin/content');
  revalidatePath('/studio/guide');
  return { success: true };
}

/**
 * 7. Content Manager: Save or Update Hook
 */
export async function saveStudioHookAction(hook: {
  id?: string;
  text: string;
  is_template: boolean;
  niche: string;
  platform: string;
  goal: string;
  style: string;
  tier_required: 'free' | 'basic' | 'pro';
  status: 'draft' | 'published' | 'archived';
}): Promise<{ error?: string; success?: boolean }> {
  const adminCtx = await getVerifiedAdminContext();
  const supabase = createServiceClient();

  if (hook.id && !hook.id.startsWith('temp_')) {
    const { error } = await supabase
      .from('studio_hooks')
      .update({
        text: hook.text,
        is_template: hook.is_template,
        niche: hook.niche,
        platform: hook.platform,
        goal: hook.goal,
        style: hook.style,
        tier_required: hook.tier_required,
        status: hook.status,
      })
      .eq('id', hook.id);

    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from('studio_hooks').insert({
      text: hook.text,
      is_template: hook.is_template,
      niche: hook.niche,
      platform: hook.platform,
      goal: hook.goal,
      style: hook.style,
      tier_required: hook.tier_required,
      status: hook.status,
    });

    if (error) return { error: error.message };
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_update_settings',
    entityType: 'content_hook',
    metadata: { niche: hook.niche, status: hook.status },
  });

  revalidatePath('/admin/content');
  revalidatePath('/studio/hooks');
  return { success: true };
}
