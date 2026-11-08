import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  getVerifiedAdminContext,
  assertFreshMfaForSensitiveAction,
  MfaReverificationRequiredError,
} from './admin-guard';
import {
  createAdminSessionPayload,
  sealAdminSession,
  getAdminSessionCookieName,
} from './admin-session';

// Mock next/navigation notFound
const mockNotFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});
vi.mock('next/navigation', () => ({
  notFound: () => mockNotFound(),
}));

// Mock next/headers cookies
const mockCookieStore = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const val = mockCookieStore.get(name);
      return val ? { value: val } : undefined;
    },
    set: (name: string, value: string) => mockCookieStore.set(name, value),
    delete: (name: string) => mockCookieStore.delete(name),
  })),
}));

// Mock Supabase Server
let mockAuthUser: { id: string; email: string } | null = null;
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: mockAuthUser },
        error: null,
      })),
    },
    rpc: vi.fn(async (name: string) => {
      if (name === 'is_owner') {
        return { data: mockAuthUser?.id === process.env.OWNER_USER_ID, error: null };
      }
      return { data: null, error: new Error('Unknown RPC') };
    }),
  })),
}));

describe('Authoritative Admin Guard (Component & Action Layer)', () => {
  const OWNER_UUID = '00000000-0000-0000-0000-000000000001';
  const ATTACKER_UUID = '99999999-9999-9999-9999-999999999999';
  const originalOwnerEnv = process.env.OWNER_USER_ID;

  beforeEach(() => {
    process.env.OWNER_USER_ID = OWNER_UUID;
    mockCookieStore.clear();
    mockNotFound.mockClear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    process.env.OWNER_USER_ID = originalOwnerEnv;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('getVerifiedAdminContext', () => {
    it('triggers notFound() when user is unauthenticated', async () => {
      mockAuthUser = null;

      await expect(getVerifiedAdminContext()).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mockNotFound).toHaveBeenCalled();
    });

    it('triggers notFound() when user is not the owner', async () => {
      mockAuthUser = { id: ATTACKER_UUID, email: 'attacker@evil.com' };

      await expect(getVerifiedAdminContext()).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mockNotFound).toHaveBeenCalled();
    });

    it('triggers notFound() when owner has no admin session cookie', async () => {
      mockAuthUser = { id: OWNER_UUID, email: 'owner@paytrail.in' };

      await expect(getVerifiedAdminContext()).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mockNotFound).toHaveBeenCalled();
    });

    it('triggers notFound() when admin session cookie is expired (> 30 min idle)', async () => {
      mockAuthUser = { id: OWNER_UUID, email: 'owner@paytrail.in' };
      const payload = createAdminSessionPayload(OWNER_UUID);
      const ciphertext = sealAdminSession(payload);
      mockCookieStore.set(getAdminSessionCookieName(), ciphertext);

      // Advance 31 minutes
      vi.advanceTimersByTime(31 * 60 * 1000);

      await expect(getVerifiedAdminContext()).rejects.toThrow('NEXT_NOT_FOUND');
      expect(mockNotFound).toHaveBeenCalled();
    });

    it('returns verified context when user is owner and session is valid', async () => {
      mockAuthUser = { id: OWNER_UUID, email: 'owner@paytrail.in' };
      const payload = createAdminSessionPayload(OWNER_UUID);
      const ciphertext = sealAdminSession(payload);
      mockCookieStore.set(getAdminSessionCookieName(), ciphertext);

      const ctx = await getVerifiedAdminContext();
      expect(ctx.user.id).toBe(OWNER_UUID);
      expect(ctx.session.owner_id).toBe(OWNER_UUID);
    });
  });

  describe('assertFreshMfaForSensitiveAction', () => {
    it('succeeds when MFA was verified within the last 5 minutes', async () => {
      mockAuthUser = { id: OWNER_UUID, email: 'owner@paytrail.in' };
      const payload = createAdminSessionPayload(OWNER_UUID);
      mockCookieStore.set(getAdminSessionCookieName(), sealAdminSession(payload));

      // Advance 4 minutes
      vi.advanceTimersByTime(4 * 60 * 1000);

      const ctx = await assertFreshMfaForSensitiveAction();
      expect(ctx.user.id).toBe(OWNER_UUID);
    });

    it('throws MfaReverificationRequiredError when MFA verification is older than 5 minutes', async () => {
      mockAuthUser = { id: OWNER_UUID, email: 'owner@paytrail.in' };
      const payload = createAdminSessionPayload(OWNER_UUID);
      mockCookieStore.set(getAdminSessionCookieName(), sealAdminSession(payload));

      // Advance 6 minutes
      vi.advanceTimersByTime(6 * 60 * 1000);

      await expect(assertFreshMfaForSensitiveAction()).rejects.toThrow(
        MfaReverificationRequiredError
      );
    });
  });
});
