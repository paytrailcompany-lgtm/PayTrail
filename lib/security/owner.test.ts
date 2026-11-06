import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  verifyOwnerAccess,
  assertOwnerAccess,
  isOwnerConfigured,
  OwnerAccessDeniedError,
} from './owner';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/types/database';

describe('Single-Owner Authoritative Security Module', () => {
  const originalEnv = process.env.OWNER_USER_ID;
  const VALID_OWNER_UUID = '00000000-0000-0000-0000-000000000001';
  const ATTACKER_UUID = '99999999-9999-9999-9999-999999999999';

  beforeEach(() => {
    process.env.OWNER_USER_ID = VALID_OWNER_UUID;
  });

  afterEach(() => {
    process.env.OWNER_USER_ID = originalEnv;
    vi.restoreAllMocks();
  });

  function createMockSupabase(rpcResult: { data: boolean | null; error: Error | null } | (() => Promise<never>)) {
    return {
      rpc: vi.fn().mockImplementation((name: string) => {
        if (name === 'is_owner') {
          if (typeof rpcResult === 'function') {
            return rpcResult();
          }
          return Promise.resolve(rpcResult);
        }
        return Promise.resolve({ data: null, error: new Error('Unknown RPC') });
      }),
    } as unknown as SupabaseClient<Database>;
  }

  describe('isOwnerConfigured', () => {
    it('returns true when OWNER_USER_ID is populated', () => {
      process.env.OWNER_USER_ID = VALID_OWNER_UUID;
      expect(isOwnerConfigured()).toBe(true);
    });

    it('returns false when OWNER_USER_ID is missing or whitespace', () => {
      delete process.env.OWNER_USER_ID;
      expect(isOwnerConfigured()).toBe(false);

      process.env.OWNER_USER_ID = '   ';
      expect(isOwnerConfigured()).toBe(false);
    });
  });

  describe('verifyOwnerAccess (Fail-Closed Architecture)', () => {
    it('denies access if userId is unauthenticated or empty', async () => {
      const mockSupabase = createMockSupabase({ data: true, error: null });

      const res1 = await verifyOwnerAccess(mockSupabase, null);
      expect(res1.isOwner).toBe(false);
      expect(res1.reason).toBe('UNAUTHENTICATED');

      const res2 = await verifyOwnerAccess(mockSupabase, undefined);
      expect(res2.isOwner).toBe(false);
      expect(res2.reason).toBe('UNAUTHENTICATED');

      const res3 = await verifyOwnerAccess(mockSupabase, '');
      expect(res3.isOwner).toBe(false);
      expect(res3.reason).toBe('UNAUTHENTICATED');

      // RPC should never be invoked when unauthenticated
      expect(mockSupabase.rpc).not.toHaveBeenCalled();
    });

    it('fails closed if OWNER_USER_ID environment variable is missing', async () => {
      delete process.env.OWNER_USER_ID;
      const mockSupabase = createMockSupabase({ data: true, error: null });

      const res = await verifyOwnerAccess(mockSupabase, VALID_OWNER_UUID);
      expect(res.isOwner).toBe(false);
      expect(res.reason).toBe('MISSING_ENV');
      expect(mockSupabase.rpc).not.toHaveBeenCalled();
    });

    it('denies access if userId does not match OWNER_USER_ID', async () => {
      const mockSupabase = createMockSupabase({ data: true, error: null });

      const res = await verifyOwnerAccess(mockSupabase, ATTACKER_UUID);
      expect(res.isOwner).toBe(false);
      expect(res.reason).toBe('USER_MISMATCH');
      expect(mockSupabase.rpc).not.toHaveBeenCalled();
    });

    it('denies access if is_owner() RPC returns false (database mismatch)', async () => {
      const mockSupabase = createMockSupabase({ data: false, error: null });

      const res = await verifyOwnerAccess(mockSupabase, VALID_OWNER_UUID);
      expect(res.isOwner).toBe(false);
      expect(res.reason).toBe('DB_MISMATCH');
      expect(mockSupabase.rpc).toHaveBeenCalledWith('is_owner');
    });

    it('denies access if is_owner() RPC returns an error', async () => {
      const mockSupabase = createMockSupabase({
        data: null,
        error: new Error('Permission denied or network failure'),
      });

      const res = await verifyOwnerAccess(mockSupabase, VALID_OWNER_UUID);
      expect(res.isOwner).toBe(false);
      expect(res.reason).toBe('RPC_ERROR');
    });

    it('denies access if is_owner() RPC throws an unhandled exception', async () => {
      const mockSupabase = createMockSupabase(() => {
        throw new Error('Fatal socket abort');
      });

      const res = await verifyOwnerAccess(mockSupabase, VALID_OWNER_UUID);
      expect(res.isOwner).toBe(false);
      expect(res.reason).toBe('RPC_ERROR');
    });

    it('grants access ONLY when OWNER_USER_ID matches AND is_owner() returns true', async () => {
      const mockSupabase = createMockSupabase({ data: true, error: null });

      const res = await verifyOwnerAccess(mockSupabase, VALID_OWNER_UUID);
      expect(res.isOwner).toBe(true);
      expect(res.reason).toBeUndefined();
      expect(mockSupabase.rpc).toHaveBeenCalledWith('is_owner');
    });
  });

  describe('assertOwnerAccess', () => {
    it('throws OwnerAccessDeniedError when access is denied', async () => {
      const mockSupabase = createMockSupabase({ data: false, error: null });

      await expect(assertOwnerAccess(mockSupabase, ATTACKER_UUID)).rejects.toThrow(
        OwnerAccessDeniedError
      );

      try {
        await assertOwnerAccess(mockSupabase, ATTACKER_UUID);
      } catch (err) {
        expect(err).toBeInstanceOf(OwnerAccessDeniedError);
        expect((err as OwnerAccessDeniedError).code).toBe('USER_MISMATCH');
      }
    });

    it('resolves silently when access is granted', async () => {
      const mockSupabase = createMockSupabase({ data: true, error: null });
      await expect(assertOwnerAccess(mockSupabase, VALID_OWNER_UUID)).resolves.toBeUndefined();
    });
  });
});
