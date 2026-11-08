import 'server-only';
import { cookies } from 'next/headers';

export interface ViewAsSession {
  owner_id: string;
  target_user_id: string;
  target_handle: string;
  started_at: number;
  expires_at: number;
}

/**
 * Returns the current active View-As session if valid and unexpired
 */
export async function getViewAsSession(): Promise<ViewAsSession | null> {
  const cookieStore = await cookies();
  const cookie = cookieStore.get('pt-view-as');
  if (!cookie?.value) return null;

  try {
    const parsed = JSON.parse(cookie.value) as ViewAsSession;
    if (parsed.expires_at && Date.now() < parsed.expires_at && parsed.target_user_id) {
      return parsed;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Calculates remaining active minutes for a View-As session.
 */
export function getViewAsRemainingMinutes(session: ViewAsSession | null): number {
  if (!session) return 0;
  return Math.max(1, Math.ceil((session.expires_at - Date.now()) / (60 * 1000)));
}

/**
 * Checks if a Read-Only View-As session is currently active
 */
export async function isViewAsActive(): Promise<boolean> {
  const session = await getViewAsSession();
  return Boolean(session);
}

/**
 * Assert that the current request is NOT in a read-only View-As session.
 * Throws an error or returns false if called inside a mutation.
 */
export async function assertNotViewAsReadOnly(): Promise<void> {
  const active = await isViewAsActive();
  if (active) {
    throw new Error('Action blocked: Read-only View-As session is active. Modifications are prohibited.');
  }
}
