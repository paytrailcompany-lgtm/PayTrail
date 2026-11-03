import { describe, it, expect, beforeEach } from 'vitest';
import {
  checkRateLimit,
  rateLimitAuth,
  rateLimitReminders,
  rateLimitInvoices,
  resetMemoryRateLimiter,
} from './ratelimit';

describe('Fintech Rate Limiting Module', () => {
  beforeEach(() => {
    resetMemoryRateLimiter();
  });

  it('allows requests within limit and tracks remaining quota', async () => {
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

  it('blocks requests once limit is exceeded', async () => {
    const id = 'test_user_2';
    // Exhaust quota (limit = 2)
    await checkRateLimit(id, 2, 60);
    await checkRateLimit(id, 2, 60);

    const blocked = await checkRateLimit(id, 2, 60);
    expect(blocked.success).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it('enforces auth limiter with 5 attempts max', async () => {
    const ip = '192.168.1.1';
    for (let i = 0; i < 5; i++) {
      const res = await rateLimitAuth(ip);
      expect(res.success).toBe(true);
    }

    const exceeded = await rateLimitAuth(ip);
    expect(exceeded.success).toBe(false);
  });

  it('isolates different identifiers', async () => {
    const userA = 'user_a';
    const userB = 'user_b';

    await checkRateLimit(userA, 1, 60);
    const blockedA = await checkRateLimit(userA, 1, 60);
    expect(blockedA.success).toBe(false);

    // User B should still have quota
    const resB = await checkRateLimit(userB, 1, 60);
    expect(resB.success).toBe(true);
  });
});

