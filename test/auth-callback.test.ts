import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET } from '@/app/auth/callback/route';

// Mock Supabase server client
const mockExchangeCodeForSession = vi.fn();
const mockVerifyOtp = vi.fn();
const mockGetUser = vi.fn();
const mockFrom = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      exchangeCodeForSession: mockExchangeCodeForSession,
      verifyOtp: mockVerifyOtp,
      getUser: mockGetUser,
    },
    from: mockFrom,
  })),
}));

describe('Auth Callback Route Handler (/auth/callback)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: { id: 'test-user-123' } }, error: null });
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: { onboarding_completed: true }, error: null }),
        }),
      }),
    });
  });

  it('exchanges OAuth authorization code for session and redirects to dashboard', async () => {
    mockExchangeCodeForSession.mockResolvedValue({ data: { session: {} }, error: null });

    const req = new Request('https://paytrail.online/auth/callback?code=valid-code-123', {
      headers: {
        host: 'paytrail.online',
        'x-forwarded-proto': 'https',
      },
    });

    const res = await GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://paytrail.online/dashboard');
    expect(mockExchangeCodeForSession).toHaveBeenCalledWith('valid-code-123');
  });

  it('redirects to /onboarding if user profile indicates onboarding is incomplete', async () => {
    mockExchangeCodeForSession.mockResolvedValue({ data: { session: {} }, error: null });
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: { onboarding_completed: false }, error: null }),
        }),
      }),
    });

    const req = new Request('https://paytrail.online/auth/callback?code=valid-code-456', {
      headers: {
        host: 'paytrail.online',
        'x-forwarded-proto': 'https',
      },
    });

    const res = await GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://paytrail.online/onboarding');
  });

  it('gracefully handles code exchange error without throwing 500', async () => {
    mockExchangeCodeForSession.mockResolvedValue({
      data: null,
      error: { message: 'Invalid or expired auth code', status: 400 },
    });

    const req = new Request('https://paytrail.online/auth/callback?code=bad-code', {
      headers: {
        host: 'paytrail.online',
        'x-forwarded-proto': 'https',
      },
    });

    const res = await GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://paytrail.online/login?error=auth_callback_failed');
  });

  it('handles provider-level access_denied error gracefully', async () => {
    const req = new Request('https://paytrail.online/auth/callback?error=access_denied', {
      headers: {
        host: 'paytrail.online',
        'x-forwarded-proto': 'https',
      },
    });

    const res = await GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://paytrail.online/login?error=access_denied');
  });

  it('handles missing code and token gracefully', async () => {
    const req = new Request('https://paytrail.online/auth/callback', {
      headers: {
        host: 'paytrail.online',
        'x-forwarded-proto': 'https',
      },
    });

    const res = await GET(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://paytrail.online/login?error=invalid_callback_params');
  });

  it('survives in production mode without DPDP_IP_SALT or ADMIN_SECRET', async () => {
    const origEnv = { ...process.env };
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.DPDP_IP_SALT;
    delete process.env.ADMIN_SECRET;

    mockExchangeCodeForSession.mockResolvedValue({ data: { session: {} }, error: null });

    try {
      const req = new Request('https://paytrail.online/auth/callback?code=prod-code-789', {
        headers: {
          host: 'paytrail.online',
          'x-forwarded-proto': 'https',
          'x-real-ip': '49.207.210.10',
        },
      });

      const res = await GET(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe('https://paytrail.online/dashboard');
    } finally {
      process.env = origEnv;
    }
  });
});
