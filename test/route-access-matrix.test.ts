import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

// Mock Supabase SSR module
const mockGetUser = vi.fn();
vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getUser: mockGetUser,
    },
  })),
}));

// Mock Security Alerts and Rate Limiters
vi.mock('@/lib/security/admin-alerts', () => ({
  sendAdminSecurityAlert: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/security/ratelimit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/security/ratelimit')>();
  return {
    ...actual,
    rateLimitAdmin: vi.fn().mockResolvedValue({ success: true, limit: 5, remaining: 4, reset: Date.now() + 60000 }),
    rateLimitPortal: vi.fn().mockResolvedValue({ success: true, limit: 30, remaining: 29, reset: Date.now() + 60000 }),
    rateLimitAuthCallback: vi.fn().mockResolvedValue({ success: true, limit: 10, remaining: 9, reset: Date.now() + 60000 }),
  };
});

// Mock Admin Session verification
const mockValidateAdminSession = vi.fn();
const mockUnsealAdminSession = vi.fn();
const mockTouchAdminSession = vi.fn();
const mockSealAdminSession = vi.fn();

vi.mock('@/lib/security/admin-session', () => ({
  getAdminSessionCookieName: () => '__Secure-pt-adm-sess',
  unsealAdminSession: (...args: unknown[]) => mockUnsealAdminSession(...args),
  validateAdminSession: (...args: unknown[]) => mockValidateAdminSession(...args),
  touchAdminSession: (...args: unknown[]) => mockTouchAdminSession(...args),
  sealAdminSession: (...args: unknown[]) => mockSealAdminSession(...args),
  getAdminSessionCookieOptions: () => ({ httpOnly: true, secure: true, sameSite: 'strict', path: '/' }),
}));

function createRequest(path: string, options: { method?: string; headers?: Record<string, string>; cookies?: Record<string, string> } = {}): NextRequest {
  const url = `http://localhost:3000${path}`;
  const headers = new Headers(options.headers || {});
  return new NextRequest(url, {
    method: options.method || 'GET',
    headers,
  });
}

describe('Authoritative Route Access Matrix (FIX 1 Verification)', () => {
  const TEST_CRON_SECRET = 'test_cron_secret_777';
  const OWNER_UUID = '00000000-0000-0000-0000-000000000001';
  const CUSTOMER_UUID = '00000000-0000-0000-0000-000000000099';

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = TEST_CRON_SECRET;
    process.env.OWNER_USER_ID = OWNER_UUID;
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mock.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'mock_anon_key';
    (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
  });

  // ============================================================================
  // PERSONA 1: LOGGED-OUT UNKOWN VISITOR
  // ============================================================================
  describe('Persona 1: Logged-Out Visitor', () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({ data: { user: null } });
    });

    const PUBLIC_PAGE_ROUTES = [
      '/',
      '/install',
      '/terms',
      '/privacy',
      '/contact',
      '/refund-cancellation',
      '/design-system',
      '/offline',
      '/tools',
      '/tools/invoice-generator',
      '/tools/tds-calculator',
      '/tools/late-fee-calculator',
      '/u/rohit',
      '/u/tech-creator/rate-card',
      '/auth/callback',
      '/robots.txt',
      '/sitemap.xml',
      '/manifest.webmanifest',
      '/favicon.ico',
      '/security.txt',
    ];

    PUBLIC_PAGE_ROUTES.forEach((route) => {
      it(`allows public route without redirect: ${route}`, async () => {
        const req = createRequest(route);
        const res = await updateSession(req);

        expect(res.status).toBe(200);
        expect(res.headers.get('location')).toBeNull();
      });
    });

    it('allows external Brand Approval Portal without login redirect and adds strict noindex & no-referrer headers', async () => {
      const portalToken = 'a'.repeat(64);
      const req = createRequest(`/portal/${portalToken}`);
      const res = await updateSession(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('location')).toBeNull();
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');
      expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
    });

    it('strictly avoids loose prefix matches (e.g. /users or /upgrade must redirect to login, not match /u)', async () => {
      const reqUsers = createRequest('/users');
      const resUsers = await updateSession(reqUsers);
      expect(resUsers.status).toBe(307);
      expect(resUsers.headers.get('location')).toContain('/login?redirectTo=%2Fusers');

      const reqUpgrade = createRequest('/upgrade');
      const resUpgrade = await updateSession(reqUpgrade);
      expect(resUpgrade.status).toBe(307);
      expect(resUpgrade.headers.get('location')).toContain('/login?redirectTo=%2Fupgrade');
    });

    const PROTECTED_CREATOR_ROUTES = [
      '/dashboard',
      '/deals',
      '/deals/new',
      '/deals/123/edit',
      '/invoices',
      '/invoices/new',
      '/settings',
      '/settings/billing',
      '/settings/whatsapp',
      '/studio',
      '/studio/captions',
      '/studio/ideas',
      '/checkout',
      '/checkout?plan=pro&billing=yearly',
      '/onboarding',
      '/help',
    ];

    PROTECTED_CREATOR_ROUTES.forEach((route) => {
      it(`redirects unauthenticated access on protected route to /login: ${route}`, async () => {
        const req = createRequest(route);
        const res = await updateSession(req);

        expect(res.status).toBe(307);
        const location = res.headers.get('location');
        expect(location).toContain('/login?redirectTo=');
      });
    });

    it('returns stealth 404 rewrite on /admin for logged-out visitor', async () => {
      const req = createRequest('/admin');
      const res = await updateSession(req);

      expect(res.status).toBe(404);
      expect(res.headers.get('location')).toBeNull();
    });

    it('returns 401 for /api/cron/reminders without authorization header (never 307)', async () => {
      const req = createRequest('/api/cron/reminders', { method: 'POST' });
      const res = await updateSession(req);

      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error).toContain('Unauthorized: Missing or invalid cron');
    });

    it('returns 401 for /api/cron/whatsapp-cleanup without authorization header', async () => {
      const req = createRequest('/api/cron/whatsapp-cleanup', { method: 'POST' });
      const res = await updateSession(req);

      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error).toContain('Unauthorized: Missing or invalid cron');
    });

    it('returns 401 for /api/cron/reminders with wrong secret token', async () => {
      const req = createRequest('/api/cron/reminders', {
        method: 'POST',
        headers: { authorization: 'Bearer wrong_secret' },
      });
      const res = await updateSession(req);

      expect(res.status).toBe(401);
    });

    it('passes webhooks through to route handlers without requiring user session', async () => {
      const reqRzp = createRequest('/api/webhooks/razorpay', { method: 'POST' });
      const resRzp = await updateSession(reqRzp);
      expect(resRzp.status).toBe(200);

      const reqWa = createRequest('/api/webhooks/whatsapp', { method: 'POST' });
      const resWa = await updateSession(reqWa);
      expect(resWa.status).toBe(200);
    });
  });

  // ============================================================================
  // PERSONA 2: NORMAL LOGGED-IN CUSTOMER
  // ============================================================================
  describe('Persona 2: Normal Authenticated Customer', () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({
        data: {
          user: {
            id: CUSTOMER_UUID,
            email: 'customer@example.com',
            email_confirmed_at: '2026-01-01T00:00:00Z',
          },
        },
      });
    });

    it('allows customer to access /dashboard and creator routes without redirect', async () => {
      const req = createRequest('/dashboard');
      const res = await updateSession(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('location')).toBeNull();
    });

    it('redirects authenticated customer from /login and /signup to /dashboard', async () => {
      const reqLogin = createRequest('/login');
      const resLogin = await updateSession(reqLogin);
      expect(resLogin.status).toBe(307);
      expect(resLogin.headers.get('location')).toContain('/dashboard');

      const reqSignup = createRequest('/signup');
      const resSignup = await updateSession(reqSignup);
      expect(resSignup.status).toBe(307);
      expect(resSignup.headers.get('location')).toContain('/dashboard');
    });

    it('returns stealth 404 rewrite to /not-found when normal customer accesses /admin', async () => {
      const req = createRequest('/admin');
      const res = await updateSession(req);

      expect(res.status).toBe(404);
      expect(res.headers.get('location')).toBeNull();
    });

    it('returns stealth 404 rewrite to /not-found when customer accesses /api/admin/metrics', async () => {
      const req = createRequest('/api/admin/metrics');
      const res = await updateSession(req);

      expect(res.status).toBe(404);
    });
  });

  // ============================================================================
  // PERSONA 3: PLATFORM OWNER (WITH ADMIN MFA)
  // ============================================================================
  describe('Persona 3: Platform Owner', () => {
    beforeEach(() => {
      mockGetUser.mockResolvedValue({
        data: {
          user: {
            id: OWNER_UUID,
            email: 'owner@paytrail.today',
            email_confirmed_at: '2026-01-01T00:00:00Z',
          },
        },
      });
    });

    it('redirects verified owner to MFA challenge if admin session cookie is missing', async () => {
      mockUnsealAdminSession.mockReturnValue(null);
      mockValidateAdminSession.mockReturnValue({ valid: false, session: null });

      const req = createRequest('/admin');
      const res = await updateSession(req);

      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toContain('/admin/verify-mfa');
    });

    it('allows verified owner with active MFA session to access /admin', async () => {
      const mockSession = {
        userId: OWNER_UUID,
        authLevel: 'aal2',
        issuedAt: Date.now(),
        lastActiveAt: Date.now(),
        expiresAt: Date.now() + 14400000,
        idleTimeoutAt: Date.now() + 900000,
      };

      mockUnsealAdminSession.mockReturnValue(mockSession);
      mockValidateAdminSession.mockReturnValue({ valid: true, session: mockSession });
      mockTouchAdminSession.mockReturnValue(mockSession);
      mockSealAdminSession.mockReturnValue('sealed_cookie_cipher');

      const req = createRequest('/admin');
      const res = await updateSession(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('location')).toBeNull();
    });
  });

  // ============================================================================
  // PERSONA 4: SECRET-PROTECTED MACHINE CALLER
  // ============================================================================
  describe('Persona 4: Secret-Protected Machine Caller', () => {
    it('allows /api/cron/reminders with valid Bearer CRON_SECRET to proceed (200 pass-through)', async () => {
      const req = createRequest('/api/cron/reminders', {
        method: 'POST',
        headers: { authorization: `Bearer ${TEST_CRON_SECRET}` },
      });
      const res = await updateSession(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('location')).toBeNull();
    });

    it('allows /api/cron/whatsapp-cleanup with valid Bearer CRON_SECRET to proceed (200 pass-through)', async () => {
      const req = createRequest('/api/cron/whatsapp-cleanup', {
        method: 'POST',
        headers: { authorization: `Bearer ${TEST_CRON_SECRET}` },
      });
      const res = await updateSession(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('location')).toBeNull();
    });
  });
});
