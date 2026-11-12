import 'server-only';
import { cookies } from 'next/headers';
import { encrypt, decrypt, isEncrypted } from '@/lib/security/encryption';

export interface ViewAsSession {
  owner_id: string;
  target_user_id: string;
  target_handle: string;
  started_at: number;
  expires_at: number;
}

/**
 * Encrypts and signs a View-As session payload using AES-256-GCM so client cookies cannot be forged.
 */
export function sealViewAsSession(session: ViewAsSession): string {
  return encrypt(JSON.stringify(session));
}

/**
 * Unseals and verifies an AES-256-GCM View-As cookie payload.
 * Rejects unsigned raw JSON strings or tampered ciphertexts.
 */
export function unsealViewAsSession(rawValue: string | undefined | null): ViewAsSession | null {
  if (!rawValue || typeof rawValue !== 'string' || !isEncrypted(rawValue)) {
    return null;
  }

  try {
    const decrypted = decrypt(rawValue);
    const parsed = JSON.parse(decrypted) as ViewAsSession;

    if (
      !parsed ||
      typeof parsed.target_user_id !== 'string' ||
      typeof parsed.owner_id !== 'string' ||
      typeof parsed.expires_at !== 'number'
    ) {
      return null;
    }

    const configuredOwnerId = process.env.OWNER_USER_ID?.trim();
    if (configuredOwnerId && parsed.owner_id !== configuredOwnerId) {
      return null;
    }

    if (Date.now() >= parsed.expires_at) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

/**
 * Returns the current active View-As session if valid, authenticated, and unexpired.
 */
export async function getViewAsSession(): Promise<ViewAsSession | null> {
  const cookieStore = await cookies();
  const cookie = cookieStore.get('pt-view-as');
  return unsealViewAsSession(cookie?.value);
}

/**
 * Calculates remaining active minutes for a View-As session.
 */
export function getViewAsRemainingMinutes(session: ViewAsSession | null): number {
  if (!session) return 0;
  return Math.max(1, Math.ceil((session.expires_at - Date.now()) / (60 * 1000)));
}

/**
 * Checks if a Read-Only View-As session is currently active.
 */
export async function isViewAsActive(): Promise<boolean> {
  const session = await getViewAsSession();
  return Boolean(session);
}

/**
 * Assert that the current request is NOT in a read-only View-As session.
 * Throws an error if called inside any user mutation action.
 */
export async function assertNotViewAsReadOnly(): Promise<void> {
  const active = await isViewAsActive();
  if (active) {
    throw new Error('Action blocked: Read-only View-As session is active. Modifications are prohibited.');
  }
}
