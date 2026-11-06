import 'server-only';

import { encrypt, decrypt } from '@/lib/security/encryption';
import { logger } from '@/lib/logger';

export interface AdminSessionPayload {
  owner_id: string;
  session_started_at: number; // Epoch ms when MFA was completed
  last_activity_at: number;   // Epoch ms of last active admin request
  mfa_verified_at: number;    // Epoch ms of most recent TOTP verification (5-min window)
}

export type AdminSessionValidationCode =
  | 'VALID'
  | 'MISSING'
  | 'CORRUPT'
  | 'EXPIRED_MAX'
  | 'EXPIRED_IDLE'
  | 'OWNER_MISMATCH';

export interface AdminSessionValidationResult {
  valid: boolean;
  code: AdminSessionValidationCode;
  session?: AdminSessionPayload;
}

export const ADMIN_SESSION_MAX_DURATION_MS = 4 * 60 * 60 * 1000; // 4 hours maximum lifetime
export const ADMIN_SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000;      // 30 minutes idle timeout
export const ADMIN_MFA_SENSITIVE_WINDOW_MS = 5 * 60 * 1000;       // 5 minutes recent MFA requirement

export const ADMIN_SESSION_COOKIE_NAME = '__Host-pt-admin-session';
export const ADMIN_SESSION_COOKIE_NAME_DEV = 'pt-admin-session';

/**
 * Returns the appropriate cookie name depending on production HTTPS environment.
 */
export function getAdminSessionCookieName(): string {
  return process.env.NODE_ENV === 'production'
    ? ADMIN_SESSION_COOKIE_NAME
    : ADMIN_SESSION_COOKIE_NAME_DEV;
}

/**
 * Returns standard secure cookie options for the admin session.
 */
export function getAdminSessionCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict' as const,
    path: '/',
    maxAge: Math.floor(ADMIN_SESSION_MAX_DURATION_MS / 1000), // Max 4 hours
  };
}

/**
 * Seals an admin session payload into an encrypted ciphertext string.
 */
export function sealAdminSession(payload: AdminSessionPayload): string {
  const raw = JSON.stringify(payload);
  return encrypt(raw);
}

/**
 * Unseals and validates an encrypted admin session ciphertext.
 */
export function unsealAdminSession(ciphertext: string | null | undefined): AdminSessionPayload | null {
  if (!ciphertext || typeof ciphertext !== 'string' || ciphertext.trim() === '') {
    return null;
  }

  try {
    const decrypted = decrypt(ciphertext);
    if (!decrypted) return null;
    const parsed = JSON.parse(decrypted) as AdminSessionPayload;

    if (
      !parsed.owner_id ||
      typeof parsed.session_started_at !== 'number' ||
      typeof parsed.last_activity_at !== 'number' ||
      typeof parsed.mfa_verified_at !== 'number'
    ) {
      return null;
    }

    return parsed;
  } catch (err) {
    logger.warn('[SECURITY] Failed to unseal admin session cookie', { err });
    return null;
  }
}

/**
 * Creates a brand-new admin session payload upon successful MFA TOTP challenge.
 */
export function createAdminSessionPayload(ownerId: string): AdminSessionPayload {
  const now = Date.now();
  return {
    owner_id: ownerId.trim(),
    session_started_at: now,
    last_activity_at: now,
    mfa_verified_at: now,
  };
}

/**
 * Validates an admin session payload against 4-hour max, 30-minute idle, and owner identity.
 */
export function validateAdminSession(
  payload: AdminSessionPayload | null | undefined
): AdminSessionValidationResult {
  if (!payload) {
    return { valid: false, code: 'MISSING' };
  }

  const configuredOwnerId = process.env.OWNER_USER_ID?.trim();
  if (!configuredOwnerId || payload.owner_id !== configuredOwnerId) {
    return { valid: false, code: 'OWNER_MISMATCH' };
  }

  const now = Date.now();

  // 1. Check absolute max session duration (4 hours)
  if (now - payload.session_started_at > ADMIN_SESSION_MAX_DURATION_MS) {
    return { valid: false, code: 'EXPIRED_MAX', session: payload };
  }

  // 2. Check idle timeout (30 minutes)
  if (now - payload.last_activity_at > ADMIN_SESSION_IDLE_TIMEOUT_MS) {
    return { valid: false, code: 'EXPIRED_IDLE', session: payload };
  }

  return { valid: true, code: 'VALID', session: payload };
}

/**
 * Checks whether the admin session has verified MFA within the last 5 minutes.
 * Required for sensitive actions (reveal masked data, plan override, kill switch, view-as, user deletion).
 */
export function isRecentMfaVerified(payload: AdminSessionPayload | null | undefined): boolean {
  if (!payload) return false;
  const validation = validateAdminSession(payload);
  if (!validation.valid) return false;

  const now = Date.now();
  return now - payload.mfa_verified_at <= ADMIN_MFA_SENSITIVE_WINDOW_MS;
}

/**
 * Refreshes the last_activity_at timestamp on an active session.
 */
export function touchAdminSession(payload: AdminSessionPayload): AdminSessionPayload {
  return {
    ...payload,
    last_activity_at: Date.now(),
  };
}

/**
 * Refreshes the mfa_verified_at timestamp after re-verifying TOTP for sensitive actions.
 */
export function recordFreshMfaVerification(payload: AdminSessionPayload): AdminSessionPayload {
  const now = Date.now();
  return {
    ...payload,
    last_activity_at: now,
    mfa_verified_at: now,
  };
}
