'use server';

import { headers, cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { getVerifiedAdminContext, assertFreshMfaForSensitiveAction } from '@/lib/security/admin-guard';
import { safeDecryptPan, safeDecryptBankDetails } from '@/lib/security/encryption';
import { logAuditEvent } from '@/lib/audit';
import { sendAdminSecurityAlert } from '@/lib/security/admin-alerts';
import { sealViewAsSession } from '@/lib/security/view-as';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createSafeActionError } from '@/lib/security/safe-errors';

const adminCustomerReasonSchema = z
  .object({
    customerId: z.string().trim().uuid('Invalid customer ID.'),
    reason: z
      .string()
      .trim()
      .min(5, 'Please provide a valid reason (min 5 characters).')
      .max(500, 'Reason cannot exceed 500 characters.'),
  })
  .strict();

const overridePlanInputSchema = z
  .object({
    customerId: z.string().trim().uuid('Invalid customer ID.'),
    newPlan: z.enum(['free', 'basic', 'pro', 'intermediate']),
    reason: z
      .string()
      .trim()
      .min(5, 'Please provide an explicit reason for this plan override (min 5 characters).')
      .max(500, 'Reason cannot exceed 500 characters.'),
  })
  .strict();

const toggleFreezeInputSchema = z
  .object({
    customerId: z.string().trim().uuid('Invalid customer ID.'),
    shouldFreeze: z.boolean(),
    reason: z.string().trim().max(500, 'Reason cannot exceed 500 characters.'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.shouldFreeze && data.reason.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please provide a valid reason (min 3 characters) when freezing an account.',
        path: ['reason'],
      });
    }
  });

/**
 * 1. Reveal Masked Sensitive Customer Data
 * Strictly requires fresh MFA verification within the last 5 minutes.
 * Logs event in immutable audit trail and dispatches critical security alert.
 */
export async function revealCustomerSensitiveDataAction(
  customerId: string,
  reason: string
): Promise<{
  error?: string;
  pan?: string;
  bankDetails?: Record<string, unknown> | null;
  upiId?: string;
}> {
  const parsed = adminCustomerReasonSchema.safeParse({ customerId, reason });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid input parameters.' };
  }
  const { customerId: validCustomerId, reason: validReason } = parsed.data;

  // 1. Enforces single-owner identity AND fresh MFA within last 5 minutes
  const adminCtx = await assertFreshMfaForSensitiveAction();

  const supabase = createServiceClient();
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, pan, bank_details, upi_id, full_name, handle')
    .eq('id', validCustomerId)
    .single();

  if (error || !profile) {
    return { error: 'Customer profile not found.' };
  }

  // Decrypt sensitive credentials (avoid crashing admin reveal on stale pre-rotation ciphertext)
  const decryptedPan = safeDecryptPan(profile.pan).value;
  const decryptedBank = profile.bank_details ? safeDecryptBankDetails(profile.bank_details).value : null;

  const headerList = await headers();
  const clientIp =
    headerList.get('x-real-ip')?.trim() ||
    headerList.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown';

  // 2. Log to audit trail
  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_reveal_sensitive',
    entityType: 'profile_pii',
    entityId: validCustomerId,
    metadata: {
      reason: validReason,
      target_handle: profile.handle,
    },
  });

  // 3. Dispatch critical security alert
  await sendAdminSecurityAlert({
    type: 'ADMIN_SENSITIVE_REVEAL',
    severity: 'CRITICAL',
    title: 'Customer Sensitive Financial Data Revealed',
    ip: clientIp,
    reason: validReason,
    targetUser: `${profile.full_name} (@${profile.handle})`,
    details: { customer_id: validCustomerId, reason: validReason },
  });

  return {
    pan: decryptedPan || undefined,
    bankDetails: decryptedBank as Record<string, unknown> | null,
    upiId: profile.upi_id,
  };
}

/**
 * 2. Manual Creator Plan Override
 * Requires fresh MFA. Bypasses normal billing for manual account adjustments.
 */
export async function overrideCustomerPlanAction(
  customerId: string,
  newPlan: 'free' | 'basic' | 'pro' | 'intermediate',
  reason: string
): Promise<{ error?: string; success?: boolean }> {
  const parsed = overridePlanInputSchema.safeParse({ customerId, newPlan, reason });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid plan override input.' };
  }
  const { customerId: validCustomerId, newPlan: validPlan, reason: validReason } = parsed.data;

  const adminCtx = await assertFreshMfaForSensitiveAction();

  const supabase = createServiceClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan, full_name, handle')
    .eq('id', validCustomerId)
    .single();

  const oldPlan = profile?.plan || 'free';

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ plan: validPlan })
    .eq('id', validCustomerId);

  if (updateError) {
    return createSafeActionError('overrideCustomerPlanAction', updateError, 'Unable to override customer plan.');
  }

  const headerList = await headers();
  const clientIp =
    headerList.get('x-real-ip')?.trim() ||
    headerList.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown';

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_plan_override',
    entityType: 'profile_plan',
    entityId: validCustomerId,
    metadata: { old_plan: oldPlan, new_plan: validPlan, reason: validReason },
  });

  await sendAdminSecurityAlert({
    type: 'ADMIN_PLAN_OVERRIDE',
    severity: 'HIGH',
    title: `Plan Override: @${profile?.handle} (${oldPlan} -> ${validPlan})`,
    ip: clientIp,
    reason: validReason,
    targetUser: profile?.handle,
    details: { old_plan: oldPlan, new_plan: validPlan, reason: validReason },
  });

  revalidatePath(`/admin/users`);
  revalidatePath(`/admin/users/${validCustomerId}`);
  return { success: true };
}

/**
 * 3. Freeze / Unfreeze Customer Account
 */
export async function toggleFreezeAccountAction(
  customerId: string,
  shouldFreeze: boolean,
  reason: string
): Promise<{ error?: string; success?: boolean }> {
  const parsed = toggleFreezeInputSchema.safeParse({ customerId, shouldFreeze, reason });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid freeze account input.' };
  }
  const { customerId: validCustomerId, shouldFreeze: validFreeze, reason: validReason } = parsed.data;

  const adminCtx = await assertFreshMfaForSensitiveAction();

  const supabase = createServiceClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      is_frozen: validFreeze,
      frozen_reason: validFreeze ? validReason : null,
      frozen_at: validFreeze ? new Date().toISOString() : null,
    })
    .eq('id', validCustomerId);

  if (error) {
    return createSafeActionError('toggleFreezeAccountAction', error, 'Unable to update account freeze status.');
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_freeze_user',
    entityType: 'profile_status',
    entityId: validCustomerId,
    metadata: { frozen: validFreeze, reason: validReason },
  });

  revalidatePath(`/admin/users`);
  revalidatePath(`/admin/users/${validCustomerId}`);
  return { success: true };
}

/**
 * 4. Start 15-Minute Read-Only View-As Session
 */
export async function startViewAsSessionAction(
  targetUserId: string,
  targetHandle: string
): Promise<void> {
  const adminCtx = await assertFreshMfaForSensitiveAction();
  const validUserId = z.string().uuid().parse(targetUserId);
  const cleanHandle = z.string().trim().min(1).max(60).parse(targetHandle);

  const now = Date.now();
  const expiresAt = now + 15 * 60 * 1000; // Strictly 15 minutes

  const payload = {
    owner_id: adminCtx.user.id,
    target_user_id: validUserId,
    target_handle: cleanHandle,
    started_at: now,
    expires_at: expiresAt,
  };

  const cookieStore = await cookies();
  cookieStore.set('pt-view-as', sealViewAsSession(payload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60,
  });

  const headerList = await headers();
  const clientIp = headerList.get('x-real-ip')?.trim() || headerList.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_view_as',
    entityType: 'view_as_session',
    entityId: validUserId,
    metadata: { target_handle: cleanHandle },
  });

  await sendAdminSecurityAlert({
    type: 'ADMIN_VIEW_AS_ACTIVATED',
    severity: 'HIGH',
    title: `Read-Only View-As Activated for @${cleanHandle}`,
    ip: clientIp,
    targetUser: cleanHandle,
    details: { target_user_id: validUserId, target_handle: cleanHandle },
  });

  redirect('/dashboard');
}

/**
 * Exit View-As Session
 */
export async function exitViewAsSessionAction(): Promise<void> {
  await getVerifiedAdminContext();
  const cookieStore = await cookies();
  cookieStore.delete('pt-view-as');
  redirect('/admin/users');
}
