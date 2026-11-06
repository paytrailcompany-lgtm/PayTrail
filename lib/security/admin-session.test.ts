import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  sealAdminSession,
  unsealAdminSession,
  createAdminSessionPayload,
  validateAdminSession,
  isRecentMfaVerified,
  touchAdminSession,
  recordFreshMfaVerification,
  ADMIN_SESSION_MAX_DURATION_MS,
  ADMIN_SESSION_IDLE_TIMEOUT_MS,
  ADMIN_MFA_SENSITIVE_WINDOW_MS,
  type AdminSessionPayload,
} from './admin-session';

describe('Admin Session Security & Limits', () => {
  const OWNER_UUID = '00000000-0000-0000-0000-000000000001';
  const originalOwnerEnv = process.env.OWNER_USER_ID;

  beforeEach(() => {
    process.env.OWNER_USER_ID = OWNER_UUID;
    vi.useFakeTimers();
  });

  afterEach(() => {
    process.env.OWNER_USER_ID = originalOwnerEnv;
    vi.useRealTimers();
  });

  it('seals and unseals session payload with AES-256-GCM encryption', () => {
    const payload = createAdminSessionPayload(OWNER_UUID);
    const ciphertext = sealAdminSession(payload);

    expect(ciphertext).toMatch(/^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
    expect(ciphertext).not.toContain(OWNER_UUID);

    const unsealed = unsealAdminSession(ciphertext);
    expect(unsealed).toEqual(payload);
  });

  it('gracefully handles missing, empty, or corrupt ciphertexts without throwing', () => {
    expect(unsealAdminSession(null)).toBeNull();
    expect(unsealAdminSession('')).toBeNull();
    expect(unsealAdminSession('invalid_ciphertext')).toBeNull();
    expect(unsealAdminSession('v1:bad:tag:data')).toBeNull();
  });

  describe('Session Duration & Idle Enforcements', () => {
    it('validates a freshly created admin session as VALID', () => {
      const payload = createAdminSessionPayload(OWNER_UUID);
      const res = validateAdminSession(payload);

      expect(res.valid).toBe(true);
      expect(res.code).toBe('VALID');
      expect(res.session).toEqual(payload);
    });

    it('denies access if owner_id does not match OWNER_USER_ID', () => {
      const payload = createAdminSessionPayload('99999999-9999-9999-9999-999999999999');
      const res = validateAdminSession(payload);

      expect(res.valid).toBe(false);
      expect(res.code).toBe('OWNER_MISMATCH');
    });

    it('enforces 30-minute idle timeout', () => {
      const payload = createAdminSessionPayload(OWNER_UUID);

      // Fast-forward 29 minutes (active)
      vi.advanceTimersByTime(29 * 60 * 1000);
      expect(validateAdminSession(payload).valid).toBe(true);

      // Fast-forward another 2 minutes (31 minutes idle)
      vi.advanceTimersByTime(2 * 60 * 1000);
      const expired = validateAdminSession(payload);
      expect(expired.valid).toBe(false);
      expect(expired.code).toBe('EXPIRED_IDLE');
    });

    it('slidingly refreshes idle timeout via touchAdminSession', () => {
      let payload = createAdminSessionPayload(OWNER_UUID);

      // Advance 25 minutes
      vi.advanceTimersByTime(25 * 60 * 1000);
      payload = touchAdminSession(payload);

      // Advance another 20 minutes (total 45 minutes elapsed, but only 20 min idle since touch)
      vi.advanceTimersByTime(20 * 60 * 1000);
      expect(validateAdminSession(payload).valid).toBe(true);
    });

    it('strictly enforces 4-hour absolute session cap even with ongoing activity', () => {
      let payload = createAdminSessionPayload(OWNER_UUID);

      // Keep touching every 20 minutes for 3 hours and 50 minutes
      for (let i = 0; i < 11; i++) {
        vi.advanceTimersByTime(20 * 60 * 1000);
        payload = touchAdminSession(payload);
        expect(validateAdminSession(payload).valid).toBe(true);
      }

      // Advance past 4 hours absolute limit (241 minutes total)
      vi.advanceTimersByTime(25 * 60 * 1000);
      payload = touchAdminSession(payload);

      const maxExpired = validateAdminSession(payload);
      expect(maxExpired.valid).toBe(false);
      expect(maxExpired.code).toBe('EXPIRED_MAX');
    });
  });

  describe('5-Minute Recent MFA for Sensitive Actions', () => {
    it('allows sensitive actions within 5 minutes of MFA verification', () => {
      const payload = createAdminSessionPayload(OWNER_UUID);
      expect(isRecentMfaVerified(payload)).toBe(true);

      // 4 minutes later
      vi.advanceTimersByTime(4 * 60 * 1000);
      expect(isRecentMfaVerified(payload)).toBe(true);
    });

    it('rejects sensitive actions once 5 minutes have elapsed without fresh MFA', () => {
      const payload = createAdminSessionPayload(OWNER_UUID);

      // 5 minutes and 1 second later
      vi.advanceTimersByTime(5 * 60 * 1000 + 1000);
      expect(isRecentMfaVerified(payload)).toBe(false);
    });

    it('re-arms sensitive action window when recordFreshMfaVerification is called', () => {
      let payload = createAdminSessionPayload(OWNER_UUID);

      // Advance 10 minutes (expired sensitive window)
      vi.advanceTimersByTime(10 * 60 * 1000);
      expect(isRecentMfaVerified(payload)).toBe(false);

      // Re-verify TOTP
      payload = recordFreshMfaVerification(payload);
      expect(isRecentMfaVerified(payload)).toBe(true);

      // 3 minutes after re-verification
      vi.advanceTimersByTime(3 * 60 * 1000);
      expect(isRecentMfaVerified(payload)).toBe(true);
    });
  });
});
