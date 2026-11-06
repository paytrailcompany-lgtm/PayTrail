import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import {
  sealAdminSession,
  createAdminSessionPayload,
  getAdminSessionCookieName,
} from '@/lib/security/admin-session';
import { resetMemoryRateLimiter } from '@/lib/security/ratelimit';

// Mock Supabase SSR in middleware
vi.mock('@supabase/ssr', () => {
  return {
    createServerClient: vi.fn((_url, _key, options) => {
      return {
        auth: {
          getUser: vi.fn(async () => {
            const authHeader = options?.cookies?.getAll?.();
            const mockUserCookie = authHeader?.find((c: { name: string }) => c.name === 'mock-user-id');
            if (mockUserCookie?.value) {
              return {
                data: {
                  user: {
                    id: mockUserCookie.value,
                    email: 'test@paytrail.in',
                    email_confirmed_at: '2026-01-01T00:00:00Z',
                  },
                },
                error: null,
              };
            }
            return { data: { user: null }, error: null };
          }),
        },
      };
    }),
  };
});

describe('Stealth 404 & Admin Route Isolation Middleware', () => {
  const OWNER_UUID = '00000000-0000-0000-0000-000000000001';
  const CUSTOMER_UUID = '88888888-8888-8888-8888-888888888888';
  const originalOwnerEnv = process.env.OWNER_USER_ID;
  const originalIpsEnv = process.env.ADMIN_ALLOWED_IPS;

  beforeEach(() => {
    resetMemoryRateLimiter();
    process.env.OWNER_USER_ID = OWNER_UUID;
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mock.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'mock-anon-key';
    delete process.env.ADMIN_ALLOWED_IPS;
  });

  afterEach(() => {
    process.env.OWNER_USER_ID = originalOwnerEnv;
    process.env.ADMIN_ALLOWED_IPS = originalIpsEnv;
    vi.restoreAllMocks();
  });

  function makeRequest(urlPath: string, options?: {
    userId?: string;
    cookie?: string;
    headers?: Record<string, string>;
    method?: string;
  }) {
    const headers = new Headers(options?.headers || {});
    if (options?.userId) {
      headers.set('cookie', `mock-user-id=${options.userId}${options.cookie ? `; ${options.cookie}` : ''}`);
    } else if (options?.cookie) {
      headers.set('cookie', options.cookie);
    }

    return new NextRequest(new URL(urlPath, 'http://localhost:3000'), {
      headers,
      method: options?.method || 'GET',
    });
  }

  describe('1. Stealth 404 for Non-Owners (No Information Disclosure)', () => {
    it('returns status 404 rewrite to /not-found for logged-out visitors accessing /admin', async () => {
      const req = makeRequest('/admin');
      const res = await updateSession(req);

      expect(res.status).toBe(404);
      const rewriteHeader = res.headers.get('x-middleware-rewrite');
      expect(rewriteHeader).toContain('/not-found');
    });

    it('returns status 404 rewrite for customers accessing /admin/overview', async () => {
      const req = makeRequest('/admin/overview', { userId: CUSTOMER_UUID });
      const res = await updateSession(req);

      expect(res.status).toBe(404);
      const rewriteHeader = res.headers.get('x-middleware-rewrite');
      expect(rewriteHeader).toContain('/not-found');
    });

    it('denies forged role headers or tokens with 404', async () => {
      const req = makeRequest('/admin/overview', {
        userId: CUSTOMER_UUID,
        headers: {
          'x-user-role': 'admin',
          'x-is-admin': 'true',
          'x-supabase-role': 'service_role',
        },
      });
      const res = await updateSession(req);

      expect(res.status).toBe(404);
      expect(res.headers.get('x-middleware-rewrite')).toContain('/not-found');
    });

    it('returns status 404 for unauthenticated requests to /api/admin/metrics', async () => {
      const req = makeRequest('/api/admin/metrics');
      const res = await updateSession(req);

      expect(res.status).toBe(404);
      expect(res.headers.get('x-middleware-rewrite')).toContain('/not-found');
    });

    it('rejects cross-origin POST requests to /api/admin with 404', async () => {
      const req = makeRequest('/api/admin/action', {
        userId: OWNER_UUID,
        method: 'POST',
        headers: {
          origin: 'https://evil-attacker.com',
        },
      });
      const res = await updateSession(req);

      expect(res.status).toBe(404);
      expect(res.headers.get('x-middleware-rewrite')).toContain('/not-found');
    });
  });

  describe('2. Optional IP Allowlist (ADMIN_ALLOWED_IPS)', () => {
    it('returns 404 if client IP is not in ADMIN_ALLOWED_IPS even for the owner', async () => {
      process.env.ADMIN_ALLOWED_IPS = '198.51.100.1, 198.51.100.2';

      const req = makeRequest('/admin', {
        userId: OWNER_UUID,
        headers: {
          'x-forwarded-for': '203.0.113.99', // unauthorized IP
        },
      });
      const res = await updateSession(req);

      expect(res.status).toBe(404);
      expect(res.headers.get('x-middleware-rewrite')).toContain('/not-found');
    });

    it('allows access when client IP matches an IP in ADMIN_ALLOWED_IPS', async () => {
      process.env.ADMIN_ALLOWED_IPS = '198.51.100.1, 198.51.100.2';

      const req = makeRequest('/admin/verify-mfa', {
        userId: OWNER_UUID,
        headers: {
          'x-forwarded-for': '198.51.100.2',
        },
      });
      const res = await updateSession(req);

      // Successfully reaches verify-mfa without 404
      expect(res.status).not.toBe(404);
    });
  });

  describe('3. Verified Owner MFA & Session Lifecycle', () => {
    it('allows verified owner to access /admin/verify-mfa without admin session cookie', async () => {
      const req = makeRequest('/admin/verify-mfa', { userId: OWNER_UUID });
      const res = await updateSession(req);

      expect(res.status).toBe(200);
    });

    it('redirects verified owner without an active admin session to /admin/verify-mfa', async () => {
      const req = makeRequest('/admin/overview', { userId: OWNER_UUID });
      const res = await updateSession(req);

      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toContain('/admin/verify-mfa');
    });

    it('allows verified owner with active admin session cookie to access /admin/overview', async () => {
      const payload = createAdminSessionPayload(OWNER_UUID);
      const cookieName = getAdminSessionCookieName();
      const ciphertext = sealAdminSession(payload);

      const req = makeRequest('/admin/overview', {
        userId: OWNER_UUID,
        cookie: `${cookieName}=${ciphertext}`,
      });

      const res = await updateSession(req);

      // Access granted
      expect(res.status).toBe(200);

      // Verifies sliding window: cookie updated with refreshed timestamp
      const setCookie = res.headers.get('set-cookie');
      expect(setCookie).toContain(cookieName);
    });
  });
});
