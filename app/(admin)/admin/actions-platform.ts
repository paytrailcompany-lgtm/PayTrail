'use server';

import { headers } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/service';
import { getVerifiedAdminContext, assertFreshMfaForSensitiveAction } from '@/lib/security/admin-guard';
import { logAuditEvent } from '@/lib/audit';
import { sendAdminSecurityAlert } from '@/lib/security/admin-alerts';
import { Resend } from 'resend';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { siteConfig } from '@/lib/site-config';
import { sanitizeEmailHeader } from '@/lib/security/sanitize';
import { createSafeActionError } from '@/lib/security/safe-errors';

const toggleKillSwitchSchema = z
  .object({
    type: z.enum(['whatsapp', 'reminders']),
    armed: z.boolean(),
  })
  .strict();

const announcementBannerSchema = z
  .object({
    message: z.string().trim().min(1, 'Banner message is required.').max(500, 'Banner message is too long.'),
    targetPlan: z.enum(['all', 'free', 'basic', 'pro']),
    active: z.boolean(),
  })
  .strict()
  .nullable();

const toggleFeatureFlagSchema = z
  .object({
    flagName: z
      .string()
      .trim()
      .regex(/^[a-z0-9_]{2,64}$/, 'Invalid feature flag key.'),
    enabled: z.boolean(),
  })
  .strict();

const replyToSupportSchema = z
  .object({
    inquiryId: z.string().trim().uuid('Invalid inquiry ID.'),
    replyText: z
      .string()
      .trim()
      .min(5, 'Reply text must be at least 5 characters.')
      .max(5000, 'Reply text cannot exceed 5000 characters.'),
  })
  .strict();

const moderateLinkPageSchema = z
  .object({
    handle: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, 'Handle must be at least 3 characters.')
      .max(30, 'Handle cannot exceed 30 characters.')
      .regex(/^[a-z0-9][a-z0-9_-]*[a-z0-9]$/, 'Invalid creator handle format.'),
    shouldUnpublish: z.boolean(),
    reason: z.string().trim().max(500, 'Reason cannot exceed 500 characters.'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.shouldUnpublish && data.reason.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide a moderation reason when unpublishing a page.',
        path: ['reason'],
      });
    }
  });

const saveStudioGuideSchema = z
  .object({
    id: z.string().trim().uuid('Invalid guide ID.').optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2, 'Slug is required.')
      .max(120, 'Slug is too long.')
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must use lowercase letters, numbers, and hyphens.'),
    title: z.string().trim().min(2, 'Guide title is required.').max(200, 'Title is too long.'),
    topic: z.enum(['hooks', 'retention', 'formats', 'consistency', 'repurposing', 'brand_deals', 'analytics']),
    summary: z.string().trim().max(500, 'Summary is too long.'),
    body: z.string().trim().min(10, 'Guide body is too short.').max(50000, 'Guide body is too large.'),
    read_time_mins: z.number().int().min(1).max(120),
    tier_required: z.enum(['free', 'basic', 'pro']),
    status: z.enum(['draft', 'published', 'archived']),
    sort_order: z.number().int().min(0).max(10000),
  })
  .strict();

const saveStudioHookSchema = z
  .object({
    id: z.string().trim().min(1).max(64).optional(),
    text: z.string().trim().min(2, 'Hook text is required.').max(1000, 'Hook text is too long.'),
    is_template: z.boolean(),
    niche: z.string().trim().min(2).max(40).regex(/^[a-z0-9_]+$/),
    platform: z.enum(['all', 'reels', 'shorts', 'youtube', 'x']),
    goal: z.string().trim().min(2).max(40).regex(/^[a-z0-9_]+$/),
    style: z.string().trim().min(2).max(40).regex(/^[a-z0-9_]+$/),
    tier_required: z.enum(['free', 'basic', 'pro']),
    status: z.enum(['draft', 'published', 'archived']),
  })
  .strict();

/**
 * 1. Toggle Emergency Kill Switch (WhatsApp or Reminders)
 * Requires fresh MFA. Instantly pauses automated dispatch system-wide.
 */
export async function toggleKillSwitchAction(
  type: 'whatsapp' | 'reminders',
  armed: boolean
): Promise<{ error?: string; success?: boolean }> {
  const parsed = toggleKillSwitchSchema.safeParse({ type, armed });
  if (!parsed.success) {
    return { error: 'Invalid kill switch parameters.' };
  }
  const { type: validType, armed: validArmed } = parsed.data;

  const adminCtx = await assertFreshMfaForSensitiveAction();

  const supabase = createServiceClient();
  const updatePayload =
    validType === 'whatsapp'
      ? { whatsapp_kill_switch: validArmed, updated_by: adminCtx.user.id }
      : { reminders_kill_switch: validArmed, updated_by: adminCtx.user.id };

  const { error } = await supabase
    .from('admin_settings')
    .update(updatePayload)
    .eq('is_singleton', true);

  if (error) {
    return createSafeActionError('toggleKillSwitchAction', error, 'Unable to update platform kill switch.');
  }

  const headerList = await headers();
  const clientIp =
    headerList.get('x-real-ip')?.trim() ||
    headerList.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown';

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_kill_switch',
    entityType: 'platform_kill_switch',
    metadata: { switch_type: validType, armed: validArmed },
  });

  await sendAdminSecurityAlert({
    type: validArmed ? 'ADMIN_KILL_SWITCH_ARMED' : 'ADMIN_KILL_SWITCH_DISARMED',
    severity: 'CRITICAL',
    title: `Emergency Kill Switch ${validArmed ? 'ARMED (PAUSED)' : 'DISARMED (RESUMED)'}: ${validType.toUpperCase()}`,
    ip: clientIp,
    details: { switch_type: validType, armed: validArmed },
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
  const parsed = announcementBannerSchema.safeParse(banner);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid announcement banner settings.' };
  }
  const validBanner = parsed.data;

  const adminCtx = await getVerifiedAdminContext();

  const supabase = createServiceClient();
  const { error } = await supabase
    .from('admin_settings')
    .update({
      announcement_banner: validBanner,
      updated_by: adminCtx.user.id,
    })
    .eq('is_singleton', true);

  if (error) {
    return createSafeActionError('saveAnnouncementBannerAction', error, 'Unable to update announcement banner.');
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_update_settings',
    entityType: 'announcement_banner',
    metadata: { banner: validBanner },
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
  const parsed = toggleFeatureFlagSchema.safeParse({ flagName, enabled });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid feature flag parameters.' };
  }
  const { flagName: validFlagName, enabled: validEnabled } = parsed.data;

  const adminCtx = await getVerifiedAdminContext();

  const supabase = createServiceClient();
  const { data: current } = await supabase
    .from('admin_settings')
    .select('feature_flags')
    .eq('is_singleton', true)
    .single();

  const currentFlags = (current?.feature_flags as Record<string, boolean>) || {};
  const updatedFlags = { ...currentFlags, [validFlagName]: validEnabled };

  const { error } = await supabase
    .from('admin_settings')
    .update({
      feature_flags: updatedFlags,
      updated_by: adminCtx.user.id,
    })
    .eq('is_singleton', true);

  if (error) {
    return createSafeActionError('toggleFeatureFlagAction', error, 'Unable to update platform feature flag.');
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_update_settings',
    entityType: 'feature_flags',
    metadata: { flagName: validFlagName, enabled: validEnabled },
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
  const parsed = replyToSupportSchema.safeParse({ inquiryId, replyText });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid reply parameters.' };
  }
  const { inquiryId: validInquiryId, replyText: validReplyText } = parsed.data;

  const adminCtx = await getVerifiedAdminContext();
  const supabase = createServiceClient();

  const { data: inquiry, error: fetchErr } = await supabase
    .from('support_inquiries')
    .select('*')
    .eq('id', validInquiryId)
    .single();

  if (fetchErr || !inquiry) {
    return { error: 'Support inquiry not found.' };
  }

  // Dispatch email via Resend from configurable domain
  const resendApiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.SUPPORT_REPLY_EMAIL || process.env.RESEND_FROM_EMAIL || 'PayTrail Support <billing@notifications.paytrail.online>';
  const replyToEmail = siteConfig.supportEmail || undefined;

  if (resendApiKey && !resendApiKey.includes('placeholder')) {
    try {
      const resend = new Resend(resendApiKey);
      await resend.emails.send({
        from: fromEmail,
        to: [inquiry.email],
        replyTo: replyToEmail,
        subject: sanitizeEmailHeader(`Re: ${inquiry.subject}`),
        text: `${validReplyText}\n\n---\n${siteConfig.productName} Creator Support\n${siteConfig.supportEmail}\n${siteConfig.supportHours}`,
      });
    } catch {
      return { error: 'Failed to dispatch reply email through email provider.' };
    }
  }

  // Update inquiry status
  await supabase
    .from('support_inquiries')
    .update({
      status: 'replied',
      reply_notes: validReplyText,
      replied_at: new Date().toISOString(),
    })
    .eq('id', validInquiryId);

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_update_settings',
    entityType: 'support_reply',
    entityId: validInquiryId,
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
  const parsed = moderateLinkPageSchema.safeParse({ handle, shouldUnpublish, reason });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid moderation parameters.' };
  }
  const { handle: validHandle, shouldUnpublish: validUnpublish, reason: validReason } = parsed.data;

  const adminCtx = await getVerifiedAdminContext();
  const supabase = createServiceClient();

  const { error } = await supabase
    .from('creator_link_pages')
    .update({
      is_enabled: !validUnpublish,
      moderation_flagged: validUnpublish,
      moderation_reason: validUnpublish ? validReason : null,
      moderated_at: new Date().toISOString(),
    })
    .eq('handle', validHandle);

  if (error) {
    return createSafeActionError('toggleProfileUnpublishAction', error, 'Unable to update profile moderation status.');
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_unpublish_profile',
    entityType: 'link_page_moderation',
    metadata: { handle: validHandle, unpublished: validUnpublish, reason: validReason },
  });

  revalidatePath('/admin/moderation');
  revalidatePath(`/u/${validHandle}`);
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
  const parsed = saveStudioGuideSchema.safeParse(guide);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid guide fields.' };
  }
  const validGuide = parsed.data;

  const adminCtx = await getVerifiedAdminContext();
  const supabase = createServiceClient();

  if (validGuide.id) {
    const { error } = await supabase
      .from('studio_guides')
      .update({
        title: validGuide.title,
        topic: validGuide.topic,
        summary: validGuide.summary,
        body: validGuide.body,
        read_time_mins: validGuide.read_time_mins,
        tier_required: validGuide.tier_required,
        status: validGuide.status,
        sort_order: validGuide.sort_order,
      })
      .eq('id', validGuide.id);

    if (error) return createSafeActionError('saveStudioGuideAction:update', error, 'Unable to update guide.');
  } else {
    const { error } = await supabase.from('studio_guides').insert({
      slug: validGuide.slug,
      title: validGuide.title,
      topic: validGuide.topic,
      summary: validGuide.summary,
      body: validGuide.body,
      read_time_mins: validGuide.read_time_mins,
      tier_required: validGuide.tier_required,
      status: validGuide.status,
      sort_order: validGuide.sort_order,
    });

    if (error) return createSafeActionError('saveStudioGuideAction:insert', error, 'Unable to save guide.');
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_update_settings',
    entityType: 'content_guide',
    metadata: { slug: validGuide.slug, status: validGuide.status },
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
  const parsed = saveStudioHookSchema.safeParse(hook);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid hook fields.' };
  }
  const validHook = parsed.data;

  const adminCtx = await getVerifiedAdminContext();
  const supabase = createServiceClient();

  if (validHook.id && !validHook.id.startsWith('temp_')) {
    const uuidParsed = z.string().uuid().safeParse(validHook.id);
    if (!uuidParsed.success) {
      return { error: 'Invalid hook ID format.' };
    }
    const { error } = await supabase
      .from('studio_hooks')
      .update({
        text: validHook.text,
        is_template: validHook.is_template,
        niche: validHook.niche,
        platform: validHook.platform,
        goal: validHook.goal,
        style: validHook.style,
        tier_required: validHook.tier_required,
        status: validHook.status,
      })
      .eq('id', uuidParsed.data);

    if (error) return createSafeActionError('saveStudioHookAction:update', error, 'Unable to update hook.');
  } else {
    const { error } = await supabase.from('studio_hooks').insert({
      text: validHook.text,
      is_template: validHook.is_template,
      niche: validHook.niche,
      platform: validHook.platform,
      goal: validHook.goal,
      style: validHook.style,
      tier_required: validHook.tier_required,
      status: validHook.status,
    });

    if (error) return createSafeActionError('saveStudioHookAction:insert', error, 'Unable to save hook.');
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_update_settings',
    entityType: 'content_hook',
    metadata: { niche: validHook.niche, status: validHook.status },
  });

  revalidatePath('/admin/content');
  revalidatePath('/studio/hooks');
  return { success: true };
}

const revokeWhatsAppConnectionSchema = z
  .object({
    connectionId: z.string().trim().uuid('Invalid connection ID.'),
    reason: z
      .string()
      .trim()
      .min(3, 'Revocation reason must be at least 3 characters.')
      .max(500, 'Reason cannot exceed 500 characters.'),
  })
  .strict();

/**
 * Emergency Admin Action: Forcibly revoke a creator's Bring-Your-Own WhatsApp connection.
 * Requires fresh MFA. Immediately halts all outbound WhatsApp reminders from that number,
 * deletes stored API tokens from secure secrets storage, transitions status to 'revoked',
 * and records an immutable audit log entry.
 */
export async function revokeWhatsAppConnectionAction(
  connectionId: string,
  reason: string
): Promise<{ error?: string; success?: boolean }> {
  const parsed = revokeWhatsAppConnectionSchema.safeParse({ connectionId, reason });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid revocation parameters.' };
  }
  const { connectionId: validConnId, reason: validReason } = parsed.data;

  const adminCtx = await assertFreshMfaForSensitiveAction();
  const supabase = createServiceClient();

  // 1. Check existing connection
  const { data: conn, error: fetchErr } = await supabase
    .from('whatsapp_connections')
    .select('id, user_id, phone_number_id, display_phone_number, status')
    .eq('id', validConnId)
    .maybeSingle();

  if (fetchErr || !conn) {
    return { error: 'Target WhatsApp connection not found.' };
  }

  // 2. Transition status to 'revoked'
  const { error: updateErr } = await supabase
    .from('whatsapp_connections')
    .update({
      status: 'revoked',
      last_error: `Revoked by administrator: ${validReason}`,
    })
    .eq('id', validConnId);

  if (updateErr) {
    return createSafeActionError(
      'revokeWhatsAppConnectionAction',
      updateErr,
      'Failed to revoke WhatsApp connection.'
    );
  }

  // 3. Remove connection secrets from secure storage to ensure zero token replay
  await supabase
    .from('whatsapp_connection_secrets')
    .delete()
    .eq('connection_id', validConnId);

  const headerList = await headers();
  const clientIp =
    headerList.get('x-real-ip')?.trim() ||
    headerList.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown';

  // 4. Audit Log
  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'whatsapp_connection_revoked',
    entityType: 'whatsapp_connection',
    entityId: validConnId,
    metadata: {
      targetUserId: conn.user_id,
      phoneNumberId: conn.phone_number_id,
      reason: validReason,
      previousStatus: conn.status,
    },
  });

  // 5. Admin Security Alert
  await sendAdminSecurityAlert({
    type: 'ADMIN_SETTINGS_CHANGED',
    severity: 'MEDIUM',
    title: 'Creator WhatsApp Connection Revoked by Administrator',
    targetUser: conn.user_id,
    reason: validReason,
    ip: clientIp,
  });

  revalidatePath('/admin/whatsapp');
  revalidatePath('/settings/integrations/whatsapp');
  return { success: true };
}
