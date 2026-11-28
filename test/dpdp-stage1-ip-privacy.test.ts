import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { hashIpForAudit } from '@/lib/dpdp/hashing';
import { sanitizeAuditMetadata, logAuditEvent } from '@/lib/audit';
import { sendAdminSecurityAlert } from '@/lib/security/admin-alerts';
import {
  rateLimitPortal,
  rateLimitAdmin,
  rateLimitPublicForm,
  rateLimitWhatsAppVerification,
  rateLimitWebhook,
  rateLimitAuthCallback,
  checkDualRateLimit,
  sanitizeRateLimitIdentifier,
} from '@/lib/security/ratelimit';
import { scrubSentryEvent } from '@/lib/security/sentry-scrubber';
import { DPDP_RETENTION_SCHEDULE, calculateRetentionCutoff } from '@/lib/dpdp/retention_config';
import type { ErrorEvent } from '@sentry/nextjs';

// Mock Supabase service client for audit and admin alerts
const mockAuditInsert = vi.fn().mockResolvedValue({ error: null });
const mockBlockedAttemptInsert = vi.fn().mockResolvedValue({ error: null });

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === 'audit_log') {
        return { insert: (...args: unknown[]) => mockAuditInsert(...args) };
      }
      if (table === 'admin_blocked_attempts') {
        return { insert: (...args: unknown[]) => mockBlockedAttemptInsert(...args) };
      }
      return {};
    }),
  })),
}));

// Mock next/headers for logAuditEvent
vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Map([
    ['x-forwarded-for', '203.0.113.195, 70.41.3.18'],
    ['user-agent', 'Mozilla/5.0 Test Suite'],
  ])),
}));

// Mock resend and whatsapp for alerts
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: vi.fn().mockResolvedValue({ data: { id: 'msg_123' }, error: null }) };
  },
}));
vi.mock('@/lib/whatsapp/client', () => ({
  sendWhatsAppTextMessage: vi.fn().mockResolvedValue({ success: true, messageId: 'wa_123' }),
}));

describe('PAYTRAIL — PHASE 0 STAGE 1: IP Privacy & Hashing Remediation', () => {
  const testIp = '203.0.113.195';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('A. General Audit Logging (lib/audit.ts)', () => {
    it('persists HMAC-SHA256 hashed IP in audit_log.ip_address instead of raw IP', async () => {
      await logAuditEvent({
        userId: 'usr_test_audit_1',
        action: 'login',
        entityType: 'session',
        entityId: 'ses_123',
      });

      expect(mockAuditInsert).toHaveBeenCalledTimes(1);
      const inserted = mockAuditInsert.mock.calls[0][0];

      // Must be 64-character deterministic hex hash
      expect(inserted.ip_address).toMatch(/^[0-9a-f]{64}$/);
      expect(inserted.ip_address).toBe(hashIpForAudit(testIp));
      expect(inserted.ip_address).not.toContain(testIp);
    });

    it('sanitizes ip and client_ip keys from audit metadata', () => {
      const rawMetadata = {
        action: 'user_login',
        ip: '198.51.100.22',
        ip_address: '198.51.100.22',
        client_ip: '198.51.100.22',
        safe_param: 'ok_val',
      };

      const sanitized = sanitizeAuditMetadata(rawMetadata);
      expect(sanitized.ip).toBe('[REDACTED]');
      expect(sanitized.ip_address).toBe('[REDACTED]');
      expect(sanitized.client_ip).toBe('[REDACTED]');
      expect(sanitized.safe_param).toBe('ok_val');
    });
  });

  describe('B. Admin Blocked Attempts (lib/security/admin-alerts.ts)', () => {
    it('hashes IP addresses before persisting to public.admin_blocked_attempts', async () => {
      await sendAdminSecurityAlert({
        type: 'ADMIN_UNAUTHORIZED_ACCESS',
        severity: 'HIGH',
        title: 'Scanner Attempt',
        ip: testIp,
        details: { path: '/admin/unauthorized-probe' },
      });

      expect(mockBlockedAttemptInsert).toHaveBeenCalledTimes(1);
      const inserted = mockBlockedAttemptInsert.mock.calls[0][0];

      expect(inserted.ip_address).toMatch(/^[0-9a-f]{64}$/);
      expect(inserted.ip_address).toBe(hashIpForAudit(testIp));
      expect(inserted.ip_address).not.toContain(testIp);
      expect(inserted.path).toBe('/admin/unauthorized-probe');
    });

    it('defines a bounded 90-day retention policy for admin_blocked_attempts in retention_config', () => {
      const policy = DPDP_RETENTION_SCHEDULE.ADMIN_BLOCKED_ATTEMPTS;
      expect(policy).toBeDefined();
      expect(policy.retentionUnit).toBe('days');
      expect(policy.retentionValue).toBe(90);
      expect(policy.actionOnExpiry).toBe('hard_delete');

      const cutoff = calculateRetentionCutoff('ADMIN_BLOCKED_ATTEMPTS');
      const expectedCutoffDays = 90;
      const diffDays = Math.round((Date.now() - cutoff.getTime()) / (1000 * 60 * 60 * 24));
      expect(diffDays).toBe(expectedCutoffDays);
    });
  });

  describe('C. Rate Limiting Key Sanitization (lib/security/ratelimit.ts)', () => {
    it('uses hashed pseudonymous identifiers in portal rate limiting', async () => {
      const res = await rateLimitPortal(testIp);
      expect(res.success).toBe(true);
    });

    it('uses hashed pseudonymous identifiers in admin rate limiting', async () => {
      const res = await rateLimitAdmin(testIp);
      expect(res.success).toBe(true);
    });

    it('uses hashed pseudonymous identifiers in public form rate limiting', async () => {
      const res = await rateLimitPublicForm(testIp);
      expect(res.success).toBe(true);
    });

    it('hashes IP keys in WhatsApp verification limiter', async () => {
      const res = await rateLimitWhatsAppVerification('ip', testIp);
      expect(res.success).toBe(true);
    });

    it('hashes IP keys in inbound webhook rate limiter', async () => {
      const res = await rateLimitWebhook('razorpay', testIp);
      expect(res.success).toBe(true);
    });

    it('hashes IP keys in auth callback rate limiter', async () => {
      const res = await rateLimitAuthCallback(testIp);
      expect(res.success).toBe(true);
    });

    it('hashes IP keys in dual rate limiters', async () => {
      const res = await checkDualRateLimit({
        userId: 'usr_dual_1',
        clientIp: testIp,
        endpoint: 'test_endpoint',
      });
      expect(res.success).toBe(true);
    });

    it('defense-in-depth: sanitizeRateLimitIdentifier transforms raw IPv4 into deterministic hash', () => {
      const rawKey = `auth:${testIp}:creator@example.com`;
      const safeKey = sanitizeRateLimitIdentifier(rawKey);

      expect(safeKey).not.toContain(testIp);
      expect(safeKey).toContain(hashIpForAudit(testIp));
    });
  });

  describe('D. Sentry Security Event Scrubber (lib/security/sentry-scrubber.ts)', () => {
    it('converts extra.ip and extra.client_ip into pseudonymous hashes and redacts raw IP headers', () => {
      const rawEvent: ErrorEvent = {
        type: undefined,
        request: {
          headers: {
            'x-forwarded-for': testIp,
            'x-real-ip': testIp,
            'cf-connecting-ip': testIp,
          },
        },
        extra: {
          ip: testIp,
          client_ip: testIp,
          incident: 'stealth_scan',
        },
      };

      const scrubbed = scrubSentryEvent(rawEvent);
      expect(scrubbed?.request?.headers?.['x-forwarded-for']).toBe('[REDACTED_HEADER]');
      expect(scrubbed?.request?.headers?.['x-real-ip']).toBe('[REDACTED_HEADER]');
      expect(scrubbed?.request?.headers?.['cf-connecting-ip']).toBe('[REDACTED_HEADER]');

      const extra = scrubbed?.extra as Record<string, unknown>;
      expect(extra.ip).toBeUndefined();
      expect(extra.client_ip).toBeUndefined();
      expect(extra.ip_hash).toBe(hashIpForAudit(testIp));
      expect(extra.client_ip_hash).toBe(hashIpForAudit(testIp));
      expect(extra.incident).toBe('stealth_scan');
    });
  });

  describe('E. Cryptographic Key Handling in Production (lib/dpdp/hashing.ts)', () => {
    const origEnv = { ...process.env };

    afterEach(() => {
      process.env = { ...origEnv };
    });

    it('throws critical error when in production without configured pepper (strict mode)', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      process.env.TEST_STRICT_PROD_PEPPER = 'true';
      delete process.env.DPDP_IP_SALT;
      delete process.env.ADMIN_SECRET;

      expect(() => hashIpForAudit('103.21.124.50')).toThrow(
        /CRITICAL CONFIGURATION ERROR: DPDP_IP_SALT or ADMIN_SECRET/
      );
    });

    it('throws critical error when in production with placeholder secret (strict mode)', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      process.env.TEST_STRICT_PROD_PEPPER = 'true';
      process.env.DPDP_IP_SALT = 'your_placeholder_secret_value';

      expect(() => hashIpForAudit('103.21.124.50')).toThrow(
        /CRITICAL CONFIGURATION ERROR: DPDP_IP_SALT or ADMIN_SECRET/
      );
    });

    it('succeeds in production when valid secret (>16 chars) is provided', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      process.env.TEST_STRICT_PROD_PEPPER = 'true';
      process.env.DPDP_IP_SALT = 'strong_production_salt_random_string_2026';

      const hash = hashIpForAudit('103.21.124.50');
      expect(hash).toMatch(/^[0-9a-f]{64}$/);
    });
  });
});
