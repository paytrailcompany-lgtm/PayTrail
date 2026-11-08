import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { logger } from '@/lib/logger';

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number; // Unix timestamp in seconds
}

// In-memory sliding window fallback store for dev/testing when Upstash is unconfigured
interface MemoryWindow {
  timestamps: number[];
}
const memoryStore = new Map<string, MemoryWindow>();

/**
 * Initializes Upstash Redis client if environment variables are provided
 */
function getUpstashRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (url && token && !url.includes('placeholder')) {
    try {
      return new Redis({ url, token });
    } catch (err) {
      logger.warn('Failed to initialize Upstash Redis, falling back to memory store', err);
    }
  }
  return null;
}

const redisClient = getUpstashRedis();

/**
 * Core sliding window rate limiter implementation
 */
export async function checkRateLimit(
  identifier: string,
  limit: number = 10,
  windowSeconds: number = 60
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;

  // 1. Production Engine: Upstash Redis
  if (redisClient) {
    try {
      const ratelimit = new Ratelimit({
        redis: redisClient,
        limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
        prefix: 'paytrail_rl',
      });

      const res = await ratelimit.limit(identifier);
      return {
        success: res.success,
        limit: res.limit,
        remaining: res.remaining,
        reset: Math.floor(res.reset / 1000),
      };
    } catch (err) {
      logger.error('Upstash rate limiting error, falling back to in-memory limiter', err);
    }
  }

  // 2. Resilient In-Memory Sliding Window Fallback
  const key = `${identifier}_${windowSeconds}`;
  let record = memoryStore.get(key);

  if (!record) {
    record = { timestamps: [] };
    memoryStore.set(key, record);
  }

  // Purge expired timestamps outside the sliding window
  const windowStart = now - windowMs;
  record.timestamps = record.timestamps.filter((ts) => ts > windowStart);

  const isAllowed = record.timestamps.length < limit;

  if (isAllowed) {
    record.timestamps.push(now);
  }

  const remaining = Math.max(0, limit - record.timestamps.length);
  const oldestTimestamp = record.timestamps[0] || now;
  const reset = Math.floor((oldestTimestamp + windowMs) / 1000);

  // Periodically clean up memoryStore to prevent memory leak
  if (memoryStore.size > 5000) {
    for (const [k, v] of memoryStore.entries()) {
      if (v.timestamps.length === 0 || v.timestamps[v.timestamps.length - 1] < windowStart) {
        memoryStore.delete(k);
      }
    }
  }

  return {
    success: isAllowed,
    limit,
    remaining,
    reset,
  };
}

/**
 * Sensitive Route Rate Limiting Helpers
 */

/**
 * Auth Route Limiter (Login, Signup, Password Reset)
 * 5 attempts per 60 seconds per IP/Identifier
 */
export async function rateLimitAuth(identifier: string): Promise<RateLimitResult> {
  return checkRateLimit(`auth:${identifier}`, 5, 60);
}

/**
 * Automated Reminder Dispatch Limiter
 * 10 reminders per 60 seconds per creator
 */
export async function rateLimitReminders(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`reminders:${userId}`, 10, 60);
}

/**
 * Invoice Generation Limiter
 * 20 invoices per 60 seconds per creator
 */
export async function rateLimitInvoices(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`invoices:${userId}`, 20, 60);
}

/**
 * Checkout & Subscription Creation Limiter
 * 10 checkout attempts per 60 seconds per user
 */
export async function rateLimitCheckout(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`checkout:${userId}`, 10, 60);
}

/**
 * Brand Reliability Report Submission Limiter
 * 5 reports per 60 seconds per user
 */
export async function rateLimitReports(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`reports:${userId}`, 5, 60);
}

/**
 * Admin Area Scanning & Brute-Force Rate Limiter
 * 5 attempts per 60 seconds per IP
 */
export async function rateLimitAdmin(ip: string): Promise<RateLimitResult> {
  return checkRateLimit(`admin:${ip}`, 5, 60);
}

/**
 * Admin MFA Challenge Rate Limiter
 * 3 attempts per 60 seconds per IP/Owner
 */
export async function rateLimitMfa(identifier: string): Promise<RateLimitResult> {
  return checkRateLimit(`mfa:${identifier}`, 3, 60);
}

/**
 * Progressive delay calculator for failed authentication attempts.
 * Returns delay in milliseconds (e.g. 1st: 200ms, 2nd: 500ms, 3rd: 1200ms, 4th+: 2500ms).
 * Throttles brute-force timing without triggering a hard denial-of-service lockout.
 */
export function calculateProgressiveDelayMs(failedAttempts: number): number {
  if (failedAttempts <= 0) return 0;
  if (failedAttempts === 1) return 200;
  if (failedAttempts === 2) return 500;
  if (failedAttempts === 3) return 1200;
  return Math.min(5000, 1200 + (failedAttempts - 3) * 800);
}

/**
 * Reset memory store (for testing)
 */
export function resetMemoryRateLimiter(): void {
  memoryStore.clear();
}

