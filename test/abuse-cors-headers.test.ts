import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { resetMemoryRateLimiter, setTestRedisClient } from '@/lib/security/ratelimit';

vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue({
    get: (key: string) => {
      if (key === 'x-real-ip') return '203.0.113.200';
      return null;
    },
  }),
  cookies: vi.fn().mockResolvedValue({
    get: () => undefined,
  }),
}));

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: vi.fn(() => ({
    from: vi.fn(() => ({
      insert: vi.fn(() => ({
        select: () => ({
          single: () =>
            Promise.resolve({
              data: { id: '22222222-2222-4222-8222-222222222222', created_at: '2026-11-10T00:00:00Z' },
              error: null,
            }),
        }),
      })),
    })),
  })),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn().mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
    },
  }),
}));

vi.mock('resend', () => ({
  Resend: class {
    emails = {
      send: vi.fn().mockResolvedValue({ data: { id: 'mock_email' }, error: null }),
    };
  },
}));

import { OPTIONS as contactOptions, POST as contactPost } from '@/app/api/contact/route';
import {
  approveInvoiceAction,
  requestChangesAction,
  raiseDisputeAction,
  claimPaymentAction,
} from '@/app/portal/[token]/actions';

describe('Group D Abuse Protection, Rate Limiting (429), Turnstile, & CORS', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetMemoryRateLimiter();
    setTestRedisClient(undefined);
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
    process.env.NEXT_PUBLIC_APP_URL = 'https://paytrail.today';
    process.env.RESEND_API_KEY = 're_test_mock_key_123';
    process.env.OWNER_NOTIFY_EMAIL = 'owner@paytrail.today';
    process.env.RESEND_FROM_EMAIL = 'PayTrail Support <billing@notifications.paytrail.today>';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetMemoryRateLimiter();
    setTestRedisClient(undefined);
    vi.restoreAllMocks();
  });

  describe('1. /api/contact CORS & Origin Enforcement', () => {
    it('rejects cross-origin POST and OPTIONS from foreign domains with 403 and emits NO Allow-Origin header', async () => {
      const evilPostReq = new NextRequest('https://paytrail.today/api/contact', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://evil.example',
        },
        body: JSON.stringify({
          name: 'Attacker',
          email: 'attacker@evil.example',
          topic: 'other',
          message: 'Cross-origin spam payload exceeding ten chars.',
        }),
      });

      const postRes = await contactPost(evilPostReq);
      expect(postRes.status).toBe(403);
      expect(postRes.headers.get('access-control-allow-origin')).toBeNull();
      expect(postRes.headers.get('access-control-allow-credentials')).toBeNull();

      const evilOptionsReq = new NextRequest('https://paytrail.today/api/contact', {
        method: 'OPTIONS',
        headers: {
          origin: 'https://evil.example',
        },
      });
      const optionsRes = await contactOptions(evilOptionsReq);
      expect(optionsRes.status).toBe(403);
      expect(optionsRes.headers.get('access-control-allow-origin')).toBeNull();
    });

    it('allows strict first-party origin without wildcard *', async () => {
      const optReq = new NextRequest('https://paytrail.today/api/contact', {
        method: 'OPTIONS',
        headers: {
          origin: 'https://paytrail.today',
        },
      });
      const res = await contactOptions(optReq);
      expect(res.status).toBe(204);
      expect(res.headers.get('access-control-allow-origin')).toBe('https://paytrail.today');
      expect(res.headers.get('access-control-allow-origin')).not.toBe('*');
      expect(res.headers.get('access-control-allow-credentials')).toBeNull();
    });
  });

  describe('2. Repeated Requests Trigger Real HTTP 429 + Retry-After', () => {
    it('returns HTTP 429 on /api/contact after email/IP quota is exhausted', async () => {
      const statuses: number[] = [];
      let retryAfter: string | null = null;

      for (let i = 0; i < 5; i++) {
        const req = new NextRequest('https://paytrail.today/api/contact', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            origin: 'https://paytrail.today',
          },
          body: JSON.stringify({
            name: 'Repeated Tester',
            email: 'repeat@creator.in',
            topic: 'technical',
            message: 'Automated burst test validating HTTP 429 rate limiting.',
            turnstileToken: 'test_turnstile_pass',
          }),
        });

        const res = await contactPost(req);
        statuses.push(res.status);
        if (res.status === 429) {
          retryAfter = res.headers.get('retry-after');
        }
      }

      // First 3 succeed (email limit is 3/hr), 4th and 5th return proper HTTP 429
      expect(statuses.slice(0, 3)).toEqual([200, 200, 200]);
      expect(statuses.slice(3)).toEqual([429, 429]);
      expect(Number(retryAfter)).toBeGreaterThan(0);
    });
  });

  describe('3. Portal Actions Enforce Turnstile in Production (HIGH-01)', () => {
    it('blocks missing and test_turnstile_pass tokens in NODE_ENV=production across all 4 portal actions', async () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      // Provide simulated Redis so rate limiter succeeds and Turnstile check is exercised directly
      setTestRedisClient({
        eval: vi.fn().mockResolvedValue([9, 10]),
        evalsha: vi.fn().mockResolvedValue([9, 10]),
      } as never);
      process.env.TURNSTILE_SECRET_KEY = '0x4AAAAAAreal_prod_turnstile_secret';
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = '0x4AAAAAAreal_prod_turnstile_site';

      const dummyToken = 'a'.repeat(64);

      const approveMissing = await approveInvoiceAction(dummyToken, {
        notes: 'ok',
      });
      expect(approveMissing.error).toContain('Bot verification');

      const approveBypass = await approveInvoiceAction(dummyToken, {
        notes: 'ok',
        turnstileToken: 'test_turnstile_pass',
      });
      expect(approveBypass.error).toContain('Bot verification');

      const changesBypass = await requestChangesAction(dummyToken, {
        contactName: 'Rahul',
        contactEmail: 'rahul@brand.com',
        reason: 'Please update GSTIN number on invoice.',
        turnstileToken: 'XXXX.DUMMY.TOKEN',
      });
      expect(changesBypass.error).toContain('Bot verification');

      const disputeMissing = await raiseDisputeAction(dummyToken, {
        contactName: 'Sarah',
        contactEmail: 'sarah@brand.com',
        reason: 'Deliverable metrics are incorrect.',
      });
      expect(disputeMissing.error).toContain('Bot verification');

      const claimBypass = await claimPaymentAction(dummyToken, {
        utr: 'HDFC000123456',
        paidDate: '2026-11-10',
        paymentMethod: 'neft',
        contactEmail: 'fin@brand.com',
        turnstileToken: 'test_turnstile_pass',
      });
      expect(claimBypass.error).toContain('Bot verification');
    });
  });
});
