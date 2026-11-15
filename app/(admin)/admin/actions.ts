'use server';

import { headers, cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { verifyOwnerAccess } from '@/lib/security/owner';
import { uuidSchema, mfaCodeSchema } from '@/lib/validations/common';
import {
  createAdminSessionPayload,
  sealAdminSession,
  getAdminSessionCookieName,
  getAdminSessionCookieOptions,
  unsealAdminSession,
  validateAdminSession,
  recordFreshMfaVerification,
} from '@/lib/security/admin-session';
import { rateLimitMfa } from '@/lib/security/ratelimit';
import { logAuditEvent } from '@/lib/audit';
import { sendSecurityAlert } from '@/lib/security/alerts';
import { sendAdminSecurityAlert } from '@/lib/security/admin-alerts';
import { assertFreshMfaForSensitiveAction } from '@/lib/security/admin-guard';
import { createSafeActionError } from '@/lib/security/safe-errors';

export interface AdminMfaActionResult {
  error?: string;
  refId?: string;
  success?: boolean;
}

const adminMfaInputSchema = z
  .object({
    factorId: uuidSchema,
    code: mfaCodeSchema,
  })
  .strict();

/**
 * Initiates TOTP factor enrollment for the owner account.
 */
export async function enrollTotpFactorAction(): Promise<{
  error?: string;
  factorId?: string;
  qrCode?: string;
  secret?: string;
  uri?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required' };
  }

  const ownerCheck = await verifyOwnerAccess(supabase, user.id);
  if (!ownerCheck.isOwner) {
    return { error: 'Unauthorized' };
  }

  // Rate-limit enrollment attempts
  const headerList = await headers();
  const clientIp = headerList.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const rl = await rateLimitMfa(`enroll:${clientIp}`);
  if (!rl.success) {
    return { error: 'Too many enrollment attempts. Please wait 60 seconds.' };
  }

  try {
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      issuer: 'PayTrail',
    });

    if (error || !data) {
      return createSafeActionError('generateMfaEnrollmentAction', error, 'Failed to generate MFA factor. Please try again.');
    }

    return {
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
      uri: data.totp.uri,
    };
  } catch (err) {
    return { error: 'Unexpected error during MFA factor enrollment' };
  }
}

/**
 * Verifies a 6-digit TOTP challenge to unlock the admin session at AAL2.
 */
export async function verifyAdminMfaAction(
  factorId: string,
  code: string
): Promise<AdminMfaActionResult> {
  const inputValidation = adminMfaInputSchema.safeParse({ factorId, code });
  if (!inputValidation.success) {
    return { error: 'Please enter a valid 6-digit authentication code and factor ID.' };
  }
  const { factorId: cleanFactorId, code: cleanCode } = inputValidation.data;

  const headerList = await headers();
  const forwardedFor = headerList.get('x-forwarded-for');
  const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : headerList.get('x-real-ip') || 'unknown';

  // Strict rate-limiting on MFA challenge verification
  const rl = await rateLimitMfa(`verify:${clientIp}`);
  if (!rl.success) {
    await sendSecurityAlert({
      type: 'RATE_LIMIT_SPIKE',
      severity: 'HIGH',
      source: 'admin_mfa_challenge',
      details: { reason: 'MFA rate limit exceeded' },
      ip: clientIp,
    });
    return { error: 'Too many incorrect attempts. Please wait 60 seconds before trying again.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required' };
  }

  const ownerCheck = await verifyOwnerAccess(supabase, user.id);
  if (!ownerCheck.isOwner) {
    return { error: 'Unauthorized' };
  }

  // 1. Verify TOTP code with Supabase Auth Gotrue engine
  const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challengeAndVerify({
    factorId: cleanFactorId,
    code: cleanCode,
  });

  if (challengeError || !challengeData) {
    await logAuditEvent({
      userId: user.id,
      action: 'admin_login_failed',
      entityType: 'admin_session',
      entityId: user.id,
      metadata: { reason: 'Invalid TOTP code' },
    });

    await sendAdminSecurityAlert({
      type: 'ADMIN_LOGIN_FAILED',
      severity: 'HIGH',
      title: 'Failed Admin MFA Challenge',
      ip: clientIp,
      userAgent: headerList.get('user-agent') || undefined,
      reason: 'Invalid 6-digit TOTP code entered during admin challenge',
    });

    return { error: 'Invalid verification code. Please check your authenticator app.' };
  }

  // 2. Double-check AAL level
  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalData?.currentLevel !== 'aal2') {
    return { error: 'Failed to elevate session to AAL2 assurance.' };
  }

  // 3. Issue encrypted admin session cookie
  const payload = createAdminSessionPayload(user.id);
  const ciphertext = sealAdminSession(payload);
  const cookieStore = await cookies();
  const cookieName = getAdminSessionCookieName();
  const cookieOptions = getAdminSessionCookieOptions();

  cookieStore.set(cookieName, ciphertext, cookieOptions);

  // 4. Log successful admin login
  await logAuditEvent({
    userId: user.id,
    action: 'admin_login',
    entityType: 'admin_session',
    entityId: user.id,
    metadata: { aal: 'aal2', method: 'totp' },
  });

  await sendAdminSecurityAlert({
    type: 'ADMIN_LOGIN_SUCCESS',
    severity: 'MEDIUM',
    title: 'Successful Owner Admin Login (AAL2)',
    ip: clientIp,
    userAgent: headerList.get('user-agent') || undefined,
    details: { method: 'totp', aal: 'aal2' },
  });

  redirect('/admin/overview');
}

/**
 * Re-verifies TOTP code to refresh the 5-minute window for sensitive actions.
 */
export async function reverifySensitiveMfaAction(
  factorId: string,
  code: string
): Promise<AdminMfaActionResult> {
  const inputValidation = adminMfaInputSchema.safeParse({ factorId, code });
  if (!inputValidation.success) {
    return { error: 'Please enter a valid 6-digit code and factor ID.' };
  }
  const { factorId: cleanFactorId, code: cleanCode } = inputValidation.data;

  const headerList = await headers();
  const clientIp = headerList.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

  const rl = await rateLimitMfa(`reverify:${clientIp}`);
  if (!rl.success) {
    return { error: 'Too many attempts. Please wait 60 seconds.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required' };
  }

  const ownerCheck = await verifyOwnerAccess(supabase, user.id);
  if (!ownerCheck.isOwner) {
    return { error: 'Unauthorized' };
  }

  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: cleanFactorId,
    code: cleanCode,
  });

  if (error) {
    return { error: 'Invalid verification code.' };
  }

  const cookieStore = await cookies();
  const cookieName = getAdminSessionCookieName();
  const rawCookie = cookieStore.get(cookieName)?.value;
  const existingPayload = unsealAdminSession(rawCookie);
  const validation = validateAdminSession(existingPayload);

  if (!validation.valid || !validation.session) {
    return { error: 'Admin session expired. Please re-login.' };
  }

  // Update mfa_verified_at to now
  const updatedPayload = recordFreshMfaVerification(validation.session);
  const ciphertext = sealAdminSession(updatedPayload);
  cookieStore.set(cookieName, ciphertext, getAdminSessionCookieOptions());

  await logAuditEvent({
    userId: user.id,
    action: 'admin_mfa_verify',
    entityType: 'admin_session',
    entityId: user.id,
    metadata: { purpose: 'sensitive_action_reverification' },
  });

  return { success: true };
}

/**
 * Unenrolls an MFA factor.
 * Strictly restricted to active AAL2 sessions with fresh MFA verification within the last 5 minutes.
 */
export async function unenrollMfaFactorAction(factorId: string): Promise<AdminMfaActionResult> {
  const idValidation = uuidSchema.safeParse(factorId);
  if (!idValidation.success) {
    return { error: 'Invalid Factor ID format.' };
  }
  const cleanFactorId = idValidation.data;

  // Enforces AAL2 + fresh MFA within 5 minutes
  await assertFreshMfaForSensitiveAction();

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.unenroll({ factorId: cleanFactorId });

  if (error) {
    return createSafeActionError('unenrollMfaFactorAction', error, 'Failed to unenroll MFA factor. Please try again.');
  }

  // Clear admin session cookie since factor was unenrolled
  const cookieStore = await cookies();
  cookieStore.delete(getAdminSessionCookieName());

  return { success: true };
}
