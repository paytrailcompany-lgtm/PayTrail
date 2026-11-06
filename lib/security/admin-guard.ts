import 'server-only';

import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { verifyOwnerAccess, OwnerAccessDeniedError } from '@/lib/security/owner';
import {
  getAdminSessionCookieName,
  unsealAdminSession,
  validateAdminSession,
  isRecentMfaVerified,
  type AdminSessionPayload,
} from '@/lib/security/admin-session';
import { cookies } from 'next/headers';
import type { User } from '@supabase/supabase-js';

export class MfaReverificationRequiredError extends Error {
  constructor(message = 'Fresh MFA verification required within the last 5 minutes.') {
    super(message);
    this.name = 'MfaReverificationRequiredError';
  }
}

export interface VerifiedAdminContext {
  user: User;
  session: AdminSessionPayload;
}

/**
 * Authoritative Server Component / Server Action Admin Guard
 *
 * Verifies that:
 * 1. An authenticated Supabase session exists.
 * 2. The user is authoritatively verified as the platform owner (ENV + is_owner() RPC).
 * 3. A valid, unexpired encrypted admin session cookie exists (AAL2 + within 4h max and 30m idle).
 *
 * If ANY check fails: calls notFound() in Server Components or throws OwnerAccessDeniedError in Actions.
 * Never redirects, never returns 403.
 */
export async function getVerifiedAdminContext(): Promise<VerifiedAdminContext> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  // 1. Authoritative ownership check
  const ownerCheck = await verifyOwnerAccess(supabase, user.id);
  if (!ownerCheck.isOwner) {
    notFound();
  }

  // 2. Admin session cookie validation
  const cookieStore = await cookies();
  const cookieName = getAdminSessionCookieName();
  const rawCookie = cookieStore.get(cookieName)?.value;
  const payload = unsealAdminSession(rawCookie);

  const sessionValidation = validateAdminSession(payload);
  if (!sessionValidation.valid || !sessionValidation.session) {
    notFound();
  }

  return {
    user,
    session: sessionValidation.session,
  };
}

/**
 * Guard for sensitive admin actions (revealing masked PAN/bank/phone, plan override,
 * kill switch, view-as mode, user account freeze/delete).
 *
 * Requires that MFA was verified within the last 5 minutes.
 * Throws MfaReverificationRequiredError if expired.
 */
export async function assertFreshMfaForSensitiveAction(): Promise<VerifiedAdminContext> {
  const context = await getVerifiedAdminContext();

  if (!isRecentMfaVerified(context.session)) {
    throw new MfaReverificationRequiredError();
  }

  return context;
}
