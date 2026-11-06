import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/types/database';
import { logger } from '@/lib/logger';

export type OwnerVerificationFailureReason =
  | 'UNAUTHENTICATED'
  | 'MISSING_ENV'
  | 'USER_MISMATCH'
  | 'DB_MISMATCH'
  | 'RPC_ERROR';

export interface OwnerVerificationResult {
  isOwner: boolean;
  reason?: OwnerVerificationFailureReason;
}

export class OwnerAccessDeniedError extends Error {
  public readonly code: OwnerVerificationFailureReason;

  constructor(reason: OwnerVerificationFailureReason, message?: string) {
    super(message || `Admin access denied: ${reason}`);
    this.name = 'OwnerAccessDeniedError';
    this.code = reason;
  }
}

/**
 * Checks whether the server environment has an OWNER_USER_ID configured.
 */
export function isOwnerConfigured(): boolean {
  return Boolean(process.env.OWNER_USER_ID && process.env.OWNER_USER_ID.trim().length > 0);
}

/**
 * Authoritative Single-Owner Verification
 *
 * Verifies that:
 * 1. The user is authenticated (valid userId).
 * 2. OWNER_USER_ID server environment variable is non-empty.
 * 3. OWNER_USER_ID strictly matches user.id.
 * 4. Database authoritative check via is_owner() RPC (running as logged-in user) returns true.
 *
 * FAILS CLOSED: If any condition fails, returns { isOwner: false, reason }.
 * Direct table queries against owner_identity are never performed; only is_owner() is called.
 */
export async function verifyOwnerAccess(
  supabase: SupabaseClient<Database>,
  userId: string | null | undefined
): Promise<OwnerVerificationResult> {
  // 1. Must have an authenticated user ID
  if (!userId || typeof userId !== 'string' || userId.trim() === '') {
    return { isOwner: false, reason: 'UNAUTHENTICATED' };
  }

  // 2. Server-side environment variable must be configured
  const configuredOwnerId = process.env.OWNER_USER_ID?.trim();
  if (!configuredOwnerId) {
    logger.warn('[SECURITY] OWNER_USER_ID environment variable is missing or empty. Admin access denied (fail-closed).');
    return { isOwner: false, reason: 'MISSING_ENV' };
  }

  // 3. Authenticated user ID must match OWNER_USER_ID exactly
  if (configuredOwnerId !== userId.trim()) {
    return { isOwner: false, reason: 'USER_MISMATCH' };
  }

  // 4. Database authoritative check: call is_owner() RPC as the authenticated user
  try {
    const { data: isOwnerInDb, error } = await supabase.rpc('is_owner');

    if (error) {
      logger.error('[SECURITY] Error calling is_owner() RPC', error, { userId });
      return { isOwner: false, reason: 'RPC_ERROR' };
    }

    if (isOwnerInDb !== true) {
      logger.warn('[SECURITY] OWNER_USER_ID matched user ID but is_owner() returned false. Admin access denied.', { userId });
      return { isOwner: false, reason: 'DB_MISMATCH' };
    }

    return { isOwner: true };
  } catch (err) {
    logger.error('[SECURITY] Unexpected failure during is_owner() RPC call', err, { userId });
    return { isOwner: false, reason: 'RPC_ERROR' };
  }
}

/**
 * Throws OwnerAccessDeniedError if the user is not the verified owner.
 */
export async function assertOwnerAccess(
  supabase: SupabaseClient<Database>,
  userId: string | null | undefined
): Promise<void> {
  const result = await verifyOwnerAccess(supabase, userId);
  if (!result.isOwner) {
    throw new OwnerAccessDeniedError(result.reason || 'DB_MISMATCH');
  }
}
