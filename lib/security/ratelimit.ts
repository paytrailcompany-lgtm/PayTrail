import 'server-only';
import { NextResponse } from 'next/server';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { logger } from '@/lib/logger';
import { hashIpForAudit } from '@/lib/dpdp/hashing';

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number; // Unix timestamp in seconds
  failClosed?: boolean;
  reason?: string;
}

export interface RateLimiterHealth {
  status: 'operational' | 'fallback_memory' | 'unconfigured' | 'misconfigured_production' | 'fallback_production';
  store: 'upstash_redis' | 'in_memory';
  isConfigured: boolean;
  isProduction: boolean;
  isFailClosedActive: boolean;
  host?: string; // Hostname only, NEVER token or password
  message: string;
}

// In-memory sliding window fallback store for dev/testing when Upstash is unconfigured
interface MemoryWindow {
  timestamps: number[];
}
const memoryStore = new Map<string, MemoryWindow>();

// Test hook for mocking Redis client during tests
let overrideRedisClient: Redis | null | undefined = undefined;

export function setTestRedisClient(client: Redis | null | undefined): void {
  overrideRedisClient = client;
}

/**
 * Initializes Upstash Redis client if environment variables are provided
 */
export function getUpstashRedis(): Redis | null {
  if (overrideRedisClient !== undefined) {
    return overrideRedisClient;
  }

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (url && token && !url.includes('placeholder') && !token.includes('placeholder')) {
    try {
      return new Redis({ url, token });
    } catch (err) {
      logger.warn('Failed to initialize Upstash Redis, falling back to memory store', err);
    }
  }
  return null;
}

/**
 * Health check that reports whether rate limiting is correctly configured (without revealing secrets)
 */
export function getRateLimiterHealth(): RateLimiterHealth {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  const isProduction = process.env.NODE_ENV === 'production';

  const isConfigured = Boolean(
    (overrideRedisClient !== undefined && overrideRedisClient !== null) ||
    (url && token && !url.includes('placeholder') && !token.includes('placeholder'))
  );

  let host: string | undefined;
  if (url && !url.includes('placeholder')) {
    try {
      const parsed = new URL(url);
      host = parsed.hostname;
    } catch {
      host = 'invalid-url-format';
    }
  } else if (overrideRedisClient) {
    host = 'simulated-upstash-cluster.upstash.io';
  }

  if (isConfigured) {
    return {
      status: 'operational',
      store: 'upstash_redis',
      isConfigured: true,
      isProduction,
      isFailClosedActive: false,
      host,
      message: `Connected to Upstash Redis cluster (${host || 'active'})`,
    };
  }

  if (isProduction) {
    const isFailClosedActive = process.env.UPSTASH_FAIL_CLOSED === 'true';
    return {
      status: isFailClosedActive ? 'misconfigured_production' : 'fallback_production',
      store: 'in_memory',
      isConfigured: false,
      isProduction: true,
      isFailClosedActive,
      message: isFailClosedActive
        ? 'CRITICAL: Upstash Redis missing in production. Fail-closed protection is actively blocking sensitive endpoints.'
        : 'Upstash Redis unconfigured in production: falling back to in-memory sliding window rate limiting.',
    };
  }

  return {
    status: 'fallback_memory',
    store: 'in_memory',
    isConfigured: false,
    isProduction: false,
    isFailClosedActive: false,
    message: 'Development fallback: using in-memory sliding window store.',
  };
}

/**
 * Checks if a rate-limit identifier belongs to a sensitive business endpoint
 */
export function isSensitiveEndpoint(identifier: string): boolean {
  const sensitivePrefixes = [
    'auth:',
    'reminders:',
    'invoices:',
    'checkout:',
    'reports:',
    'portal:',
    'portal-',
    'portal_tok:',
    'admin:',
    'mfa:',
    'studio:',
    'inquiry_',
    'abuse_rep_',
    'tool_save_deal_',
    'ai:',
    'email:',
    'whatsapp:',
    'wa_verify:',
    'waba:',
    'privacy:',
  ];
  return sensitivePrefixes.some((prefix) => identifier.startsWith(prefix));
}

let lastAlertTimestamp = 0;
const ALERT_COOLDOWN_MS = 15 * 60 * 1000; // 15-minute aggregation window

/**
 * Asynchronously dispatches an owner alert when rate limiting fails closed in production
 */
async function triggerOwnerMisconfigurationAlert(identifier: string, reason: string): Promise<void> {
  const now = Date.now();
  if (now - lastAlertTimestamp < ALERT_COOLDOWN_MS) {
    return;
  }
  lastAlertTimestamp = now;

  try {
    const { sendAdminSecurityAlert } = await import('@/lib/security/admin-alerts');
    await sendAdminSecurityAlert({
      type: 'RATE_LIMITER_MISCONFIGURED',
      severity: 'CRITICAL',
      title: 'Production Rate Limiter Unconfigured / Offline (Failing Closed)',
      reason: `Sensitive endpoint rate check failed closed: ${reason}`,
      details: {
        identifier,
        environment: process.env.NODE_ENV || 'production',
        actionRequired: 'Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN in production environment variables.',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    logger.error('Failed to dispatch rate limiter owner alert', err);
  }
}

const IPV4_REGEX = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;

/**
 * Sanitizes any raw IPv4 addresses embedded within rate limit keys,
 * transforming them into deterministic HMAC-SHA256 hashes to prevent raw IP storage in Redis.
 */
export function sanitizeRateLimitIdentifier(identifier: string): string {
  if (!identifier) return 'unknown';
  return identifier.replace(IPV4_REGEX, (rawIp) => hashIpForAudit(rawIp));
}

/**
 * Core sliding window rate limiter implementation
 */
export async function checkRateLimit(
  identifier: string,
  limit: number = 10,
  windowSeconds: number = 60,
  options?: { isSensitive?: boolean }
): Promise<RateLimitResult> {
  const safeIdentifier = sanitizeRateLimitIdentifier(identifier);
  const isSensitive = options?.isSensitive ?? isSensitiveEndpoint(safeIdentifier);
  const isProduction = process.env.NODE_ENV === 'production';
  const redis = getUpstashRedis();

  // 1. Production Engine: Upstash Redis
  if (redis) {
    try {
      const ratelimit = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
        prefix: 'paytrail_rl',
      });

      const res = await ratelimit.limit(safeIdentifier);
      if (!res.success) {
        logger.warn('Rate limit exceeded (Upstash)', {
          identifier: safeIdentifier,
          limit: res.limit,
          remaining: res.remaining,
          reset: Math.floor(res.reset / 1000),
        });
      }
      return {
        success: res.success,
        limit: res.limit,
        remaining: res.remaining,
        reset: Math.floor(res.reset / 1000),
      };
    } catch (err) {
      logger.error('Upstash rate limiting execution error', err);
      // If Upstash runtime throws in production on a sensitive endpoint: fail closed if requested
      const isFailClosedRequested = process.env.UPSTASH_FAIL_CLOSED === 'true';
      if (isProduction && isSensitive && isFailClosedRequested) {
        await triggerOwnerMisconfigurationAlert(safeIdentifier, 'Upstash runtime request failure');
        return {
          success: false,
          limit,
          remaining: 0,
          reset: Math.floor(Date.now() / 1000) + windowSeconds,
          failClosed: true,
          reason: 'Rate limiter provider runtime error. Sensitive action blocked (fail-closed).',
        };
      }
    }
  }

  // 2. Production Fail-Closed (when Upstash Redis is unconfigured and fail-closed is explicitly requested via UPSTASH_FAIL_CLOSED=true)
  const isFailClosedRequested = process.env.UPSTASH_FAIL_CLOSED === 'true';
  if (isProduction && isSensitive && isFailClosedRequested) {
    logger.error('[CRITICAL SECURITY] Production rate limiter missing or unconfigured: failing closed for sensitive endpoint', {
      identifier: safeIdentifier,
      limit,
      windowSeconds,
    });
    await triggerOwnerMisconfigurationAlert(safeIdentifier, 'Upstash Redis variables missing in production');
    return {
      success: false,
      limit,
      remaining: 0,
      reset: Math.floor(Date.now() / 1000) + windowSeconds,
      failClosed: true,
      reason: 'Rate limiter unconfigured in production. Sensitive action blocked (fail-closed).',
    };
  }

  // 3. In-Memory Sliding Window Fallback
  if (!isProduction) {
    logger.warn(`[RateLimit Dev Warning] Upstash Redis unconfigured; using in-memory sliding window fallback for '${safeIdentifier}'.`);
  } else {
    logger.warn(`[RateLimit Production Fallback] Upstash Redis unconfigured; using in-memory sliding window fallback for '${safeIdentifier}'.`);
  }

  return checkInMemoryRateLimit(safeIdentifier, limit, windowSeconds);
}

/**
 * In-memory sliding window store algorithm
 */
function checkInMemoryRateLimit(
  identifier: string,
  limit: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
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
  } else {
    logger.warn('Rate limit exceeded (in-memory)', {
      identifier,
      limit,
      remaining: 0,
      reset: Math.floor(((record.timestamps[0] || now) + windowMs) / 1000),
    });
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
  return checkRateLimit(`auth:${identifier}`, 5, 60, { isSensitive: true });
}

/**
 * Automated Reminder Dispatch Limiter
 * 10 reminders per 60 seconds per creator
 */
export async function rateLimitReminders(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`reminders:${userId}`, 10, 60, { isSensitive: true });
}

/**
 * Invoice Generation Limiter
 * 20 invoices per 60 seconds per creator
 */
export async function rateLimitInvoices(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`invoices:${userId}`, 20, 60, { isSensitive: true });
}

/**
 * Checkout & Subscription Creation Limiter
 * 10 checkout attempts per 60 seconds per user
 */
export async function rateLimitCheckout(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`checkout:${userId}`, 10, 60, { isSensitive: true });
}

/**
 * Brand Reliability Report Submission Limiter
 * 5 reports per 60 seconds per user
 */
export async function rateLimitReports(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`reports:${userId}`, 5, 60, { isSensitive: true });
}

/**
 * Brand Review Portal IP Rate Limiter
 * 30 requests per 60 seconds per IP
 */
export async function rateLimitPortal(ip: string): Promise<RateLimitResult> {
  return checkRateLimit(`portal:${hashIpForAudit(ip)}`, 30, 60, { isSensitive: true });
}

/**
 * Admin Area Scanning & Brute-Force Rate Limiter
 * 5 attempts per 60 seconds per IP
 */
export async function rateLimitAdmin(ip: string): Promise<RateLimitResult> {
  return checkRateLimit(`admin:${hashIpForAudit(ip)}`, 5, 60, { isSensitive: true });
}

/**
 * Admin MFA Challenge Rate Limiter
 * 3 attempts per 60 seconds per IP/Owner
 */
export async function rateLimitMfa(identifier: string): Promise<RateLimitResult> {
  return checkRateLimit(`mfa:${identifier}`, 3, 60, { isSensitive: true });
}

/**
 * AI Generation Rate Limiter (Studio Ideas, Captions, Hashtags)
 * 10 requests per 60 seconds per creator
 */
export async function rateLimitAi(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`studio:ai:${userId}`, 10, 60, { isSensitive: true });
}

/**
 * Public Contact / Inquiry Form Limiter
 * 5 submissions per hour per IP
 */
export async function rateLimitPublicForm(ip: string): Promise<RateLimitResult> {
  return checkRateLimit(`inquiry_${hashIpForAudit(ip)}`, 5, 3600, { isSensitive: true });
}

/**
 * WhatsApp Phone Verification Limiter
 * - per user: 5 attempts per 1 hour
 * - per IP: 10 attempts per 1 hour
 * - per phone number hash: 3 attempts per 1 hour
 */
export async function rateLimitWhatsAppVerification(
  type: 'user' | 'ip' | 'number',
  key: string
): Promise<RateLimitResult> {
  const limits: Record<'user' | 'ip' | 'number', { max: number; windowSec: number }> = {
    user: { max: 5, windowSec: 3600 },
    ip: { max: 10, windowSec: 3600 },
    number: { max: 3, windowSec: 3600 },
  };
  const cfg = limits[type];
  const safeKey = type === 'ip' ? hashIpForAudit(key) : key;
  return checkRateLimit(`wa_verify:${type}:${safeKey}`, cfg.max, cfg.windowSec, {
    isSensitive: true,
  });
}

/**
 * Brand Portal Token Creation Limiter
 * 10 portal token creations per 60 seconds per creator
 */
export async function rateLimitPortalTokenCreation(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`portal_tok:${userId}`, 10, 60, { isSensitive: true });
}

/**
 * WABA Connection & Test Message Limiter
 * 10 attempts per 60 seconds per creator
 */
export async function rateLimitWaba(userId: string): Promise<RateLimitResult> {
  return checkRateLimit(`waba:${userId}`, 10, 60, { isSensitive: true });
}

/**
 * Inbound Webhook Flood Limiter (Razorpay / Meta WhatsApp)
 * Uses shared Upstash Redis when configured with a generous 120 req/min ceiling
 * per source IP and fails open cleanly on Redis blips so verified revenue webhooks
 * are never lost.
 */
export async function rateLimitWebhook(
  source: 'razorpay' | 'whatsapp',
  ip: string
): Promise<RateLimitResult> {
  return checkRateLimit(`webhook:${source}:${hashIpForAudit(ip)}`, 120, 60, { isSensitive: false });
}

/**
 * Safely extracts client IP address from request headers with priority:
 * 1. x-real-ip
 * 2. x-forwarded-for (first hop)
 * 3. fallback to 127.0.0.1
 */
export function extractClientIpFromHeaders(
  headerList: Headers | { get(name: string): string | null }
): string {
  const realIp = headerList.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwardedFor = headerList.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }
  return '127.0.0.1';
}

/**
 * Standardized HTTP 429 Too Many Requests response builder for Route Handlers and Middleware.
 * Emits JSON body with error message and sets Retry-After, X-RateLimit-* headers.
 */
export function createRateLimitResponse(
  result: RateLimitResult,
  customMessage: string = 'Too many requests. Please wait a moment before trying again.'
): NextResponse {
  const nowSec = Math.floor(Date.now() / 1000);
  const retryAfter = Math.max(1, result.reset - nowSec);

  return NextResponse.json(
    {
      error: 'Too Many Requests',
      message: customMessage,
      retryAfterSeconds: retryAfter,
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfter),
        'X-RateLimit-Limit': String(result.limit),
        'X-RateLimit-Remaining': String(Math.max(0, result.remaining)),
        'X-RateLimit-Reset': String(result.reset),
      },
    }
  );
}

export interface DualRateLimitOptions {
  userId?: string | null;
  clientIp: string;
  userLimit?: number;
  ipLimit?: number;
  windowSeconds?: number;
  endpoint: string;
  isSensitive?: boolean;
}

export interface DualRateLimitResult extends RateLimitResult {
  exceededScope?: 'ip' | 'user' | null;
}

/**
 * Dual Rate Limiter: Enforces simultaneous per-IP and per-User sliding window counters.
 * Prevents account rotation from a single IP and prevents multi-device abuse from a single user.
 */
export async function checkDualRateLimit(
  options: DualRateLimitOptions
): Promise<DualRateLimitResult> {
  const {
    userId,
    clientIp,
    userLimit = 60,
    ipLimit = 100,
    windowSeconds = 60,
    endpoint,
    isSensitive = false,
  } = options;

  // 1. Check IP rate limit (keyed via deterministic pseudonymous hash)
  const ipHash = hashIpForAudit(clientIp);
  const ipResult = await checkRateLimit(
    `${endpoint}:ip:${ipHash}`,
    ipLimit,
    windowSeconds,
    { isSensitive }
  );

  if (!ipResult.success) {
    logger.warn(`Dual rate limit hit on IP scope for ${endpoint}`, {
      endpoint,
      clientIpHash: ipHash,
      userId: userId || null,
      limit: ipLimit,
      reset: ipResult.reset,
    });
    return {
      ...ipResult,
      exceededScope: 'ip',
    };
  }

  // 2. Check User rate limit (when authenticated)
  if (userId) {
    const userResult = await checkRateLimit(
      `${endpoint}:user:${userId}`,
      userLimit,
      windowSeconds,
      { isSensitive }
    );

    if (!userResult.success) {
      logger.warn(`Dual rate limit hit on User scope for ${endpoint}`, {
        endpoint,
        clientIp,
        userId,
        limit: userLimit,
        reset: userResult.reset,
      });
      return {
        ...userResult,
        exceededScope: 'user',
      };
    }

    return {
      success: true,
      limit: Math.min(ipResult.limit, userResult.limit),
      remaining: Math.min(ipResult.remaining, userResult.remaining),
      reset: Math.max(ipResult.reset, userResult.reset),
      exceededScope: null,
    };
  }

  return {
    ...ipResult,
    exceededScope: null,
  };
}

/**
 * Auth Callback Route Limiter (OAuth code exchange & magic links)
 * 10 requests per 60 seconds per IP
 */
export async function rateLimitAuthCallback(ip: string): Promise<RateLimitResult> {
  return checkRateLimit(`auth_cb:${hashIpForAudit(ip)}`, 10, 60, { isSensitive: false });
}

/**
 * Automated / Manual Reminder Dispatch Dual Limiter
 * Per-user: 10 reminders / 60 seconds
 * Per-IP: 20 reminders / 60 seconds
 */
export async function rateLimitRemindersDual(
  userId: string,
  ip: string
): Promise<DualRateLimitResult> {
  return checkDualRateLimit({
    userId,
    clientIp: ip,
    userLimit: 10,
    ipLimit: 20,
    windowSeconds: 60,
    endpoint: 'reminders',
    isSensitive: true,
  });
}

/**
 * Invoice Generation & PDF Storage Upload Dual Limiter
 * Per-user: 15 invoices / 60 seconds
 * Per-IP: 30 invoices / 60 seconds
 */
export async function rateLimitInvoicesDual(
  userId: string,
  ip: string
): Promise<DualRateLimitResult> {
  return checkDualRateLimit({
    userId,
    clientIp: ip,
    userLimit: 15,
    ipLimit: 30,
    windowSeconds: 60,
    endpoint: 'invoices',
    isSensitive: true,
  });
}

/**
 * Checkout & Subscription Creation Dual Limiter
 * Per-user: 10 checkout attempts / 60 seconds
 * Per-IP: 20 checkout attempts / 60 seconds
 */
export async function rateLimitCheckoutDual(
  userId: string,
  ip: string
): Promise<DualRateLimitResult> {
  return checkDualRateLimit({
    userId,
    clientIp: ip,
    userLimit: 10,
    ipLimit: 20,
    windowSeconds: 60,
    endpoint: 'checkout',
    isSensitive: true,
  });
}

/**
 * User Data Export and Account Deletion Dual Limiter
 * Per-user: 2 requests per hour
 * Per-IP: 5 requests per hour
 */
export async function rateLimitPrivacyDual(
  userId: string,
  ip: string
): Promise<DualRateLimitResult> {
  return checkDualRateLimit({
    userId,
    clientIp: ip,
    userLimit: 2,
    ipLimit: 5,
    windowSeconds: 3600,
    endpoint: 'privacy',
    isSensitive: true,
  });
}

/**
 * Normal Authenticated CRUD Operations Dual Limiter (Deals, Milestones, Brands, Settings)
 * Per-user: 60 requests / 60 seconds
 * Per-IP: 100 requests / 60 seconds
 */
export async function rateLimitStandardCrudDual(
  userId: string,
  ip: string,
  domain: string
): Promise<DualRateLimitResult> {
  return checkDualRateLimit({
    userId,
    clientIp: ip,
    userLimit: 60,
    ipLimit: 100,
    windowSeconds: 60,
    endpoint: `crud:${domain}`,
    isSensitive: false,
  });
}

/**
 * Relaxed Static Read Rate Limiter (Security disclosures, robots, manifest)
 * 60 requests per 60 seconds per IP
 */
export async function rateLimitStaticRead(
  ip: string,
  resource: string
): Promise<RateLimitResult> {
  return checkRateLimit(`static:${resource}:${hashIpForAudit(ip)}`, 60, 60, { isSensitive: false });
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
 * Reset memory store and alert state (for testing)
 */
export function resetMemoryRateLimiter(): void {
  memoryStore.clear();
  lastAlertTimestamp = 0;
  overrideRedisClient = undefined;
}
