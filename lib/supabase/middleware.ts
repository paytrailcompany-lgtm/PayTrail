import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/lib/types/database';
import {
  getAdminSessionCookieName,
  unsealAdminSession,
  validateAdminSession,
  touchAdminSession,
  sealAdminSession,
  getAdminSessionCookieOptions,
} from '@/lib/security/admin-session';
import { rateLimitAdmin } from '@/lib/security/ratelimit';
import { sendAdminSecurityAlert } from '@/lib/security/admin-alerts';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
    // If credentials are placeholder and this is a protected route, let the page render or handle gracefully
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, {
            ...options,
            sameSite: options?.sameSite || 'lax',
            secure: process.env.NODE_ENV === 'production',
            httpOnly: options?.httpOnly ?? true,
          })
        );
      },
    },
  });

  // IMPORTANT: Do not run code between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isAuthPage = path.startsWith('/login') || path.startsWith('/signup') || path.startsWith('/auth/confirm-email');
  const isCallback = path.startsWith('/callback') || path.startsWith('/auth/callback');
  const isPublicAsset = path.startsWith('/_next') || path.startsWith('/favicon.ico') || path.includes('.');
  const isPublicPage = path === '/' || path === '/terms' || path === '/privacy' || path === '/design-system';

  if (isPublicAsset || isCallback || isPublicPage) {
    return supabaseResponse;
  }

  // ----------------------------------------------------------------------------
  // ADMIN AREA STEALTH 404 & SINGLE-OWNER GATE
  // All non-owner requests (logged-out, customers, forged tokens) to /admin/*
  // and /api/admin/* return an identical plain 404. Never 403, never redirect to login.
  // ----------------------------------------------------------------------------
  const isAdminRoute = path.startsWith('/admin') || path.startsWith('/api/admin');
  if (isAdminRoute) {
    const headerList = request.headers;
    const forwardedFor = headerList.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : headerList.get('x-real-ip') || 'unknown';

    // 1. IP Allowlist (optional via ADMIN_ALLOWED_IPS, off by default)
    const allowedIpsRaw = process.env.ADMIN_ALLOWED_IPS?.trim();
    if (allowedIpsRaw) {
      const allowedIps = allowedIpsRaw.split(',').map((ip) => ip.trim()).filter(Boolean);
      if (allowedIps.length > 0 && !allowedIps.includes(clientIp)) {
        return NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 });
      }
    }

    // 2. Strict rate-limiting for admin scanning / attempts
    const rateLimit = await rateLimitAdmin(clientIp);
    if (!rateLimit.success) {
      return NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 });
    }

    // 3. Same-origin & strict method check for /api/admin/*
    if (path.startsWith('/api/admin')) {
      if (request.method !== 'GET' && request.method !== 'POST') {
        return NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 });
      }
      if (request.method === 'POST') {
        const origin = headerList.get('origin');
        const expectedOrigin = request.nextUrl.origin;
        if (origin && origin !== expectedOrigin) {
          return NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 });
        }
      }
    }

    // 4. Fail-closed ownership check
    const configuredOwnerId = process.env.OWNER_USER_ID?.trim();
    if (!user || !configuredOwnerId || user.id !== configuredOwnerId) {
      // Summarized alert for unauthorized scanning (non-blocking)
      sendAdminSecurityAlert({
        type: 'ADMIN_UNAUTHORIZED_ACCESS',
        severity: 'HIGH',
        title: 'Unauthorized Request to Admin Area',
        ip: clientIp,
        userAgent: headerList.get('user-agent') || undefined,
        details: { path, method: request.method, target_user: user?.id || null },
      }).catch(() => {});

      return NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 });
    }

    // 5. Verified Owner: Check AAL2 MFA & Admin Session Limits
    if (path === '/admin/verify-mfa') {
      return supabaseResponse;
    }

    const cookieName = getAdminSessionCookieName();
    const rawCookie = request.cookies.get(cookieName)?.value;
    const payload = unsealAdminSession(rawCookie);
    const sessionValidation = validateAdminSession(payload);

    if (!sessionValidation.valid || !sessionValidation.session) {
      if (path.startsWith('/api/admin')) {
        return NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 });
      }
      const mfaUrl = request.nextUrl.clone();
      mfaUrl.pathname = '/admin/verify-mfa';
      return NextResponse.redirect(mfaUrl);
    }

    // Refresh sliding idle timeout (as long as under 4h cap)
    const refreshedPayload = touchAdminSession(sessionValidation.session);
    const refreshedCiphertext = sealAdminSession(refreshedPayload);
    const cookieOptions = getAdminSessionCookieOptions();

    supabaseResponse.cookies.set(cookieName, refreshedCiphertext, cookieOptions);
    return supabaseResponse;
  }

  // 1. Unauthenticated users cannot access dashboard or creator routes
  if (!user && !isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    if (path !== '/') {
      url.searchParams.set('redirectTo', path);
    }
    return NextResponse.redirect(url);
  }

  // 2. Enforce email confirmation before dashboard access in production
  if (
    user &&
    !user.email_confirmed_at &&
    process.env.NODE_ENV === 'production' &&
    !path.startsWith('/auth/confirm-email') &&
    !path.startsWith('/login')
  ) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth/confirm-email';
    return NextResponse.redirect(url);
  }

  // 3. Authenticated and confirmed users on auth pages get redirected to dashboard
  if (user && isAuthPage && path !== '/auth/confirm-email') {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

