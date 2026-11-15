import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  checkRateLimit,
  rateLimitAuth,
  rateLimitReminders,
  rateLimitInvoices,
  rateLimitCheckout,
  rateLimitReports,
  rateLimitPortal,
  rateLimitAdmin,
  rateLimitMfa,
  rateLimitAi,
  rateLimitPublicForm,
  rateLimitWhatsAppVerification,
  rateLimitPortalTokenCreation,
  rateLimitWaba,
  createRateLimitResponse,
  checkDualRateLimit,
  rateLimitAuthCallback,
  rateLimitRemindersDual,
  rateLimitInvoicesDual,
  rateLimitCheckoutDual,
  rateLimitPrivacyDual,
  rateLimitStandardCrudDual,
  rateLimitStaticRead,
  extractClientIpFromHeaders,
  getRateLimiterHealth,
  setTestRedisClient,
  resetMemoryRateLimiter,
  isSensitiveEndpoint,
} from './ratelimit';
import type { Redis } from '@upstash/redis';

describe('Fintech Distributed Rate Limiting & Fail-Closed Protection', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetMemoryRateLimiter();
    setTestRedisClient(undefined);
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetMemoryRateLimiter();
    setTestRedisClient(undefined);
  });

  describe('Development & Test In-Memory Sliding Window Fallback', () => {
    it('allows requests within limit and tracks remaining quota in dev/test', async () => {
      const id = 'test_user_1';
      const res1 = await checkRateLimit(id, 3, 60);
      expect(res1.success).toBe(true);
      expect(res1.remaining).toBe(2);

      const res2 = await checkRateLimit(id, 3, 60);
      expect(res2.success).toBe(true);
      expect(res2.remaining).toBe(1);

      const res3 = await checkRateLimit(id, 3, 60);
      expect(res3.success).toBe(true);
      expect(res3.remaining).toBe(0);
    });

    it('blocks requests once in-memory limit is exceeded', async () => {
      const id = 'test_user_2';
      await checkRateLimit(id, 2, 60);
      await checkRateLimit(id, 2, 60);

      const blocked = await checkRateLimit(id, 2, 60);
      expect(blocked.success).toBe(false);
      expect(blocked.remaining).toBe(0);
    });

    it('isolates different identifiers', async () => {
      const userA = 'user_a';
      const userB = 'user_b';

      await checkRateLimit(userA, 1, 60);
      const blockedA = await checkRateLimit(userA, 1, 60);
      expect(blockedA.success).toBe(false);

      const resB = await checkRateLimit(userB, 1, 60);
      expect(resB.success).toBe(true);
    });
  });

  describe('Production Fail-Closed Architecture', () => {
    beforeEach(() => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      (process.env as Record<string, string | undefined>).UPSTASH_FAIL_CLOSED = 'true';
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
    });

    afterEach(() => {
      delete process.env.UPSTASH_FAIL_CLOSED;
    });

    it('identifies all sensitive business endpoints correctly', () => {
      expect(isSensitiveEndpoint('auth:user@example.com')).toBe(true);
      expect(isSensitiveEndpoint('reminders:creator-uuid')).toBe(true);
      expect(isSensitiveEndpoint('invoices:creator-uuid')).toBe(true);
      expect(isSensitiveEndpoint('checkout:user-uuid')).toBe(true);
      expect(isSensitiveEndpoint('reports:user-uuid')).toBe(true);
      expect(isSensitiveEndpoint('portal:192.168.1.1')).toBe(true);
      expect(isSensitiveEndpoint('portal-approve:192.168.1.1')).toBe(true);
      expect(isSensitiveEndpoint('admin:192.168.1.1')).toBe(true);
      expect(isSensitiveEndpoint('mfa:owner-uuid')).toBe(true);
      expect(isSensitiveEndpoint('studio:user-uuid')).toBe(true);
      expect(isSensitiveEndpoint('inquiry_192.168.1.1')).toBe(true);
      expect(isSensitiveEndpoint('abuse_rep_192.168.1.1')).toBe(true);
      expect(isSensitiveEndpoint('tool_save_deal_1_192.168.1.1')).toBe(true);

      // Non-sensitive arbitrary tracking
      expect(isSensitiveEndpoint('general-analytics:page-view')).toBe(false);
    });

    it('fails closed on sensitive auth endpoints when Upstash is missing in production', async () => {
      const res = await rateLimitAuth('attacker@evil.com');
      expect(res.success).toBe(false);
      expect(res.remaining).toBe(0);
      expect(res.failClosed).toBe(true);
      expect(res.reason).toContain('fail-closed');
    });

    it('fails closed on payment reminder dispatches in production without Upstash', async () => {
      const res = await rateLimitReminders('creator_123');
      expect(res.success).toBe(false);
      expect(res.remaining).toBe(0);
      expect(res.failClosed).toBe(true);
    });

    it('fails closed on invoice generation in production without Upstash', async () => {
      const res = await rateLimitInvoices('creator_123');
      expect(res.success).toBe(false);
      expect(res.remaining).toBe(0);
      expect(res.failClosed).toBe(true);
    });

    it('fails closed on checkout attempts in production without Upstash', async () => {
      const res = await rateLimitCheckout('user_123');
      expect(res.success).toBe(false);
      expect(res.remaining).toBe(0);
      expect(res.failClosed).toBe(true);
    });

    it('fails closed on brand approval portal requests in production without Upstash', async () => {
      const res = await rateLimitPortal('198.51.100.5');
      expect(res.success).toBe(false);
      expect(res.remaining).toBe(0);
      expect(res.failClosed).toBe(true);
    });

    it('fails closed on admin scanning and MFA verification in production without Upstash', async () => {
      const adminRes = await rateLimitAdmin('203.0.113.195');
      expect(adminRes.success).toBe(false);
      expect(adminRes.failClosed).toBe(true);

      const mfaRes = await rateLimitMfa('owner_id');
      expect(mfaRes.success).toBe(false);
      expect(mfaRes.failClosed).toBe(true);
    });

    it('fails closed on AI studio generation in production without Upstash', async () => {
      const res = await rateLimitAi('creator_studio_1');
      expect(res.success).toBe(false);
      expect(res.remaining).toBe(0);
      expect(res.failClosed).toBe(true);
    });

    it('fails closed on public creator inquiry forms in production without Upstash', async () => {
      const res = await rateLimitPublicForm('198.51.100.22');
      expect(res.success).toBe(false);
      expect(res.remaining).toBe(0);
      expect(res.failClosed).toBe(true);
    });

    it('fails closed on WhatsApp verification, portal token creation, and WABA settings in production without Upstash', async () => {
      expect(isSensitiveEndpoint('wa_verify:user:u1')).toBe(true);
      expect(isSensitiveEndpoint('portal_tok:u1')).toBe(true);
      expect(isSensitiveEndpoint('waba:u1')).toBe(true);

      const waRes = await rateLimitWhatsAppVerification('user', 'u1');
      expect(waRes.success).toBe(false);
      expect(waRes.failClosed).toBe(true);

      const tokRes = await rateLimitPortalTokenCreation('u1');
      expect(tokRes.success).toBe(false);
      expect(tokRes.failClosed).toBe(true);

      const wabaRes = await rateLimitWaba('u1');
      expect(wabaRes.success).toBe(false);
      expect(wabaRes.failClosed).toBe(true);
    });
  });

  describe('Simulated Distributed Multi-Instance Serverless Rate Limiting', () => {
    it('enforces cluster-wide rate limits across independent serverless instances sharing Redis', async () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';

      // Shared remote Redis state simulating external Upstash Redis cluster
      const sharedClusterState = new Map<string, number>();
      const limit = 3;

      const mockRedisInstance = {
        eval: vi.fn(async (_script: string, keys: string[]) => {
          const key = keys[0];
          const current = sharedClusterState.get(key) || 0;
          if (current >= limit) {
            return [-1, limit]; // Rejected: remainingTokens = -1 (< 0)
          }
          const next = current + 1;
          sharedClusterState.set(key, next);
          return [limit - next, limit]; // Allowed: remainingTokens >= 0
        }),
        evalsha: vi.fn(async () => {
          throw new Error('NOSCRIPT');
        }),
      } as unknown as Redis;

      // Connect Instance A & Instance B to the shared Redis backend
      setTestRedisClient(mockRedisInstance);

      // 1. Instance A handles request 1
      const resA1 = await checkRateLimit('shared_creator_key', limit, 60);
      expect(resA1.success).toBe(true);
      expect(resA1.remaining).toBe(2);

      // 2. Instance B (different serverless container) handles request 2
      const resB1 = await checkRateLimit('shared_creator_key', limit, 60);
      expect(resB1.success).toBe(true);
      expect(resB1.remaining).toBe(1);

      // 3. Instance A handles request 3 (hits cluster limit)
      const resA2 = await checkRateLimit('shared_creator_key', limit, 60);
      expect(resA2.success).toBe(true);
      expect(resA2.remaining).toBe(0);

      // 4. Instance B handles request 4 -> Must be BLOCKED across the cluster!
      const resB2 = await checkRateLimit('shared_creator_key', limit, 60);
      expect(resB2.success).toBe(false);
      expect(resB2.remaining).toBe(0);
    });
  });

  describe('Health Check & Telemetry', () => {
    it('reports unconfigured and fallback state when Upstash variables are missing in production', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
      delete process.env.UPSTASH_FAIL_CLOSED;

      const health = getRateLimiterHealth();
      expect(health.status).toBe('fallback_production');
      expect(health.isConfigured).toBe(false);
      expect(health.isProduction).toBe(true);
      expect(health.isFailClosedActive).toBe(false);
      expect(health.host).toBeUndefined();
    });

    it('reports misconfigured_production and fail-closed when UPSTASH_FAIL_CLOSED is true', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      (process.env as Record<string, string | undefined>).UPSTASH_FAIL_CLOSED = 'true';
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;

      const health = getRateLimiterHealth();
      expect(health.status).toBe('misconfigured_production');
      expect(health.isConfigured).toBe(false);
      expect(health.isProduction).toBe(true);
      expect(health.isFailClosedActive).toBe(true);
      delete process.env.UPSTASH_FAIL_CLOSED;
    });

    it('reports fallback_memory in development mode', () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;

      const health = getRateLimiterHealth();
      expect(health.status).toBe('fallback_memory');
      expect(health.isConfigured).toBe(false);
      expect(health.isProduction).toBe(false);
      expect(health.isFailClosedActive).toBe(false);
    });

    it('reports operational and extracts hostname without exposing secrets when configured', () => {
      process.env.UPSTASH_REDIS_REST_URL = 'https://us1-delicate-fox-12345.upstash.io';
      process.env.UPSTASH_REDIS_REST_TOKEN = 'SUPER_SECRET_TOKEN_DO_NOT_LEAK';
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';

      const health = getRateLimiterHealth();
      expect(health.status).toBe('operational');
      expect(health.isConfigured).toBe(true);
      expect(health.store).toBe('upstash_redis');
      expect(health.host).toBe('us1-delicate-fox-12345.upstash.io');
      // Must NEVER reveal token
      expect(JSON.stringify(health)).not.toContain('SUPER_SECRET_TOKEN_DO_NOT_LEAK');
    });
  });

  describe('HTTP 429 Response Builder & IP Extraction', () => {
    it('builds standard HTTP 429 response with json body and rate-limit headers', async () => {
      const rateLimitResult = {
        success: false,
        limit: 10,
        remaining: 0,
        reset: Math.floor(Date.now() / 1000) + 45,
      };

      const response = createRateLimitResponse(rateLimitResult, 'Custom rate limit error message.');
      expect(response.status).toBe(429);
      expect(response.headers.get('Retry-After')).toBeDefined();
      expect(response.headers.get('X-RateLimit-Limit')).toBe('10');
      expect(response.headers.get('X-RateLimit-Remaining')).toBe('0');
      expect(response.headers.get('X-RateLimit-Reset')).toBe(String(rateLimitResult.reset));

      const body = await response.json();
      expect(body.error).toBe('Too Many Requests');
      expect(body.message).toBe('Custom rate limit error message.');
      expect(body.retryAfterSeconds).toBeGreaterThan(0);
    });

    it('extracts client IP prioritizing x-real-ip then x-forwarded-for first hop', () => {
      const headersWithBoth = new Headers({
        'x-real-ip': '203.0.113.50',
        'x-forwarded-for': '198.51.100.1, 10.0.0.1',
      });
      expect(extractClientIpFromHeaders(headersWithBoth)).toBe('203.0.113.50');

      const headersWithForwardedOnly = new Headers({
        'x-forwarded-for': '198.51.100.99, 10.0.0.1',
      });
      expect(extractClientIpFromHeaders(headersWithForwardedOnly)).toBe('198.51.100.99');

      const headersEmpty = new Headers();
      expect(extractClientIpFromHeaders(headersEmpty)).toBe('127.0.0.1');
    });
  });

  describe('Dual Rate Limiter (Per-User & Per-IP Enforcement)', () => {
    it('enforces IP limit when user is within quota', async () => {
      const clientIp = '198.51.100.77';
      // IP limit 2, user limit 10
      const res1 = await checkDualRateLimit({
        userId: 'user_x',
        clientIp,
        userLimit: 10,
        ipLimit: 2,
        windowSeconds: 60,
        endpoint: 'test_dual',
      });
      expect(res1.success).toBe(true);

      const res2 = await checkDualRateLimit({
        userId: 'user_y', // different user, same IP
        clientIp,
        userLimit: 10,
        ipLimit: 2,
        windowSeconds: 60,
        endpoint: 'test_dual',
      });
      expect(res2.success).toBe(true);

      // Third request from same IP should be blocked on IP scope
      const res3 = await checkDualRateLimit({
        userId: 'user_z',
        clientIp,
        userLimit: 10,
        ipLimit: 2,
        windowSeconds: 60,
        endpoint: 'test_dual',
      });
      expect(res3.success).toBe(false);
      expect(res3.exceededScope).toBe('ip');
    });

    it('enforces User limit when IP is within quota', async () => {
      const userId = 'creator_ab';
      // User limit 2, IP limit 10
      const res1 = await checkDualRateLimit({
        userId,
        clientIp: '198.51.100.10',
        userLimit: 2,
        ipLimit: 10,
        windowSeconds: 60,
        endpoint: 'test_user_dual',
      });
      expect(res1.success).toBe(true);

      const res2 = await checkDualRateLimit({
        userId,
        clientIp: '198.51.100.20', // different IP, same user
        userLimit: 2,
        ipLimit: 10,
        windowSeconds: 60,
        endpoint: 'test_user_dual',
      });
      expect(res2.success).toBe(true);

      // Third request from same user should be blocked on user scope
      const res3 = await checkDualRateLimit({
        userId,
        clientIp: '198.51.100.30',
        userLimit: 2,
        ipLimit: 10,
        windowSeconds: 60,
        endpoint: 'test_user_dual',
      });
      expect(res3.success).toBe(false);
      expect(res3.exceededScope).toBe('user');
    });

    it('works for unauthenticated calls (IP-only)', async () => {
      const clientIp = '198.51.100.88';
      const res1 = await checkDualRateLimit({
        clientIp,
        ipLimit: 1,
        windowSeconds: 60,
        endpoint: 'unauth_dual',
      });
      expect(res1.success).toBe(true);

      const res2 = await checkDualRateLimit({
        clientIp,
        ipLimit: 1,
        windowSeconds: 60,
        endpoint: 'unauth_dual',
      });
      expect(res2.success).toBe(false);
      expect(res2.exceededScope).toBe('ip');
    });
  });

  describe('Specialized Domain Dual Limiters', () => {
    it('rateLimitAuthCallback enforces 10 req/min limit', async () => {
      const ip = '192.0.2.1';
      for (let i = 0; i < 10; i++) {
        const r = await rateLimitAuthCallback(ip);
        expect(r.success).toBe(true);
      }
      const blocked = await rateLimitAuthCallback(ip);
      expect(blocked.success).toBe(false);
    });

    it('rateLimitRemindersDual enforces dual limits', async () => {
      const res = await rateLimitRemindersDual('user_rem_1', '192.0.2.2');
      expect(res.success).toBe(true);
      expect(res.limit).toBe(10);
    });

    it('rateLimitInvoicesDual enforces dual limits', async () => {
      const res = await rateLimitInvoicesDual('user_inv_1', '192.0.2.3');
      expect(res.success).toBe(true);
      expect(res.limit).toBe(15);
    });

    it('rateLimitCheckoutDual enforces dual limits', async () => {
      const res = await rateLimitCheckoutDual('user_chk_1', '192.0.2.4');
      expect(res.success).toBe(true);
      expect(res.limit).toBe(10);
    });

    it('rateLimitPrivacyDual enforces dual limits', async () => {
      const res = await rateLimitPrivacyDual('user_priv_1', '192.0.2.5');
      expect(res.success).toBe(true);
      expect(res.limit).toBe(2);
    });

    it('rateLimitStandardCrudDual enforces relaxed limits', async () => {
      const res = await rateLimitStandardCrudDual('user_crud_1', '192.0.2.6', 'deals');
      expect(res.success).toBe(true);
      expect(res.limit).toBe(60);
    });

    it('rateLimitStaticRead enforces relaxed read limits', async () => {
      const res = await rateLimitStaticRead('192.0.2.7', 'security_txt');
      expect(res.success).toBe(true);
      expect(res.limit).toBe(60);
    });
  });
});
