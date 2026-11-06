'use server';

import { headers, cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { getVerifiedAdminContext, assertFreshMfaForSensitiveAction } from '@/lib/security/admin-guard';
import { decryptPan, decryptBankDetails } from '@/lib/security/encryption';
import { logAuditEvent } from '@/lib/audit';
import { sendAdminSecurityAlert } from '@/lib/security/admin-alerts';
import { revalidatePath } from 'next/cache';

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
  if (!reason || reason.trim().length < 5) {
    return { error: 'Please provide a valid reason (min 5 characters) for unmasking sensitive data.' };
  }

  // 1. Enforces single-owner identity AND fresh MFA within last 5 minutes
  const adminCtx = await assertFreshMfaForSensitiveAction();

  const supabase = createServiceClient();
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, pan, bank_details, upi_id, full_name, handle')
    .eq('id', customerId)
    .single();

  if (error || !profile) {
    return { error: 'Customer profile not found.' };
  }

  // Decrypt sensitive credentials
  const decryptedPan = decryptPan(profile.pan);
  const decryptedBank = profile.bank_details ? decryptBankDetails(profile.bank_details) : null;

  const headerList = await headers();
  const clientIp = headerList.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

  // 2. Log to audit trail
  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_reveal_sensitive',
    entityType: 'profile_pii',
    entityId: customerId,
    metadata: {
      reason,
      target_handle: profile.handle,
    },
  });

  // 3. Dispatch critical security alert
  await sendAdminSecurityAlert({
    type: 'ADMIN_SENSITIVE_REVEAL',
    severity: 'CRITICAL',
    title: 'Customer Sensitive Financial Data Revealed',
    ip: clientIp,
    reason,
    targetUser: `${profile.full_name} (@${profile.handle})`,
    details: { customer_id: customerId, reason },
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
  if (!reason || reason.trim().length < 5) {
    return { error: 'Please provide an explicit reason for this plan override.' };
  }

  const adminCtx = await assertFreshMfaForSensitiveAction();

  const supabase = createServiceClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan, full_name, handle')
    .eq('id', customerId)
    .single();

  const oldPlan = profile?.plan || 'free';

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ plan: newPlan })
    .eq('id', customerId);

  if (updateError) {
    return { error: updateError.message };
  }

  const headerList = await headers();
  const clientIp = headerList.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_plan_override',
    entityType: 'profile_plan',
    entityId: customerId,
    metadata: { old_plan: oldPlan, new_plan: newPlan, reason },
  });

  await sendAdminSecurityAlert({
    type: 'ADMIN_PLAN_OVERRIDE',
    severity: 'HIGH',
    title: `Plan Override: @${profile?.handle} (${oldPlan} -> ${newPlan})`,
    ip: clientIp,
    reason,
    targetUser: profile?.handle,
    details: { old_plan: oldPlan, new_plan: newPlan, reason },
  });

  revalidatePath(`/admin/users`);
  revalidatePath(`/admin/users/${customerId}`);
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
  const adminCtx = await assertFreshMfaForSensitiveAction();

  const supabase = createServiceClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      is_frozen: shouldFreeze,
      frozen_reason: shouldFreeze ? reason : null,
      frozen_at: shouldFreeze ? new Date().toISOString() : null,
    })
    .eq('id', customerId);

  if (error) {
    return { error: error.message };
  }

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_freeze_user',
    entityType: 'profile_status',
    entityId: customerId,
    metadata: { frozen: shouldFreeze, reason },
  });

  revalidatePath(`/admin/users`);
  revalidatePath(`/admin/users/${customerId}`);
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

  const now = Date.now();
  const expiresAt = now + 15 * 60 * 1000; // Strictly 15 minutes

  const payload = {
    owner_id: adminCtx.user.id,
    target_user_id: targetUserId,
    target_handle: targetHandle,
    started_at: now,
    expires_at: expiresAt,
  };

  const cookieStore = await cookies();
  cookieStore.set('pt-view-as', JSON.stringify(payload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60,
  });

  const headerList = await headers();
  const clientIp = headerList.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

  await logAuditEvent({
    userId: adminCtx.user.id,
    action: 'admin_view_as',
    entityType: 'view_as_session',
    entityId: targetUserId,
    metadata: { target_handle: targetHandle },
  });

  await sendAdminSecurityAlert({
    type: 'ADMIN_VIEW_AS_ACTIVATED',
    severity: 'HIGH',
    title: `Read-Only View-As Activated for @${targetHandle}`,
    ip: clientIp,
    targetUser: targetHandle,
    details: { target_user_id: targetUserId, target_handle: targetHandle },
  });

  redirect('/dashboard');
}

/**
 * Exit View-As Session
 */
export async function exitViewAsSessionAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete('pt-view-as');
  redirect('/admin/users');
}
