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
import {
  rateLimitAdmin,
  rateLimitPortal,
  rateLimitAuthCallback,
  createRateLimitResponse,
  extractClientIpFromHeaders,
} from '@/lib/security/ratelimit';
import { constantTimeCompare } from '@/lib/security/constant-time';
import { generateCspNonce, buildCspHeader } from '@/lib/security/csp';

export async function updateSession(request: NextRequest) {
  const nonce = generateCspNonce();
  const isDev = process.env.NODE_ENV === 'development';
  const isHttpsRequest =
    request.nextUrl.protocol === 'https:' ||
    request.headers.get('x-forwarded-proto') === 'https';

  const cspHeaderValue = buildCspHeader({
    nonce,
    isDev,
    upgradeInsecureRequests: !isDev && isHttpsRequest,
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', cspHeaderValue);

  const path = request.nextUrl.pathname;
  const isSensitiveCachePath =
    path.startsWith('/admin') ||
    path.startsWith('/api/admin') ||
    path.startsWith('/portal/') ||
    path.startsWith('/checkout') ||
    path.startsWith('/settings') ||
    path.startsWith('/invoices') ||
    path.startsWith('/dashboard') ||
    path.startsWith('/deals') ||
    path.startsWith('/brands') ||
    path.startsWith('/studio') ||
    path.startsWith('/onboarding');

  const withCsp = (response: NextResponse): NextResponse => {
    response.headers.set('Content-Security-Policy', cspHeaderValue);
    if (isSensitiveCachePath) {
      response.headers.set(
        'Cache-Control',
        'private, no-store, no-cache, must-revalidate, max-age=0'
      );
      response.headers.set('Pragma', 'no-cache');
    }
    return response;
  };

  let supabaseResponse = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  // ----------------------------------------------------------------------------
  // 0. BLOCK SENSITIVE REPO / CONFIG / SOURCEMAP / INTERNAL FILES (Plain 404)
  // ----------------------------------------------------------------------------
  const lowerPath = path.toLowerCase();
  const isDotPath =
    (lowerPath.startsWith('/.') || lowerPath.includes('/.')) &&
    !lowerPath.startsWith('/.well-known/');
  const isBlockedRepoOrConfigPath =
    isDotPath ||
    /\.(sql|map|env|bak|log|md)$/i.test(lowerPath) ||
    lowerPath === '/package.json' ||
    lowerPath === '/package-lock.json' ||
    lowerPath === '/tsconfig.json' ||
    lowerPath.startsWith('/next.config') ||
    lowerPath === '/db' ||
    lowerPath.startsWith('/db/') ||
    lowerPath === '/docs' ||
    lowerPath.startsWith('/docs/') ||
    lowerPath === '/scripts' ||
    lowerPath.startsWith('/scripts/');

  if (isBlockedRepoOrConfigPath) {
    return withCsp(NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 }));
  }

  // Block internal /design-system showcase in production builds with real HTTP 404
  const cleanPathEarly = path.replace(/\/+$/, '') || '/';
  if (
    process.env.NODE_ENV === 'production' &&
    (cleanPathEarly === '/design-system' || lowerPath.startsWith('/design-system/'))
  ) {
    return withCsp(NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 }));
  }

  // ----------------------------------------------------------------------------
  // 1. STATIC ASSETS & METADATA (Always public, never redirected)
  // ----------------------------------------------------------------------------
  const isStaticAsset =
    path.startsWith('/_next') ||
    path.startsWith('/images/') ||
    path.startsWith('/icons/') ||
    path.startsWith('/screenshots/') ||
    path === '/favicon.ico' ||
    path === '/icon.png' ||
    path === '/apple-icon.png' ||
    path === '/robots.txt' ||
    path === '/sitemap.xml' ||
    path === '/manifest.webmanifest' ||
    path === '/security.txt' ||
    path === '/.well-known/assetlinks.json' ||
    path === '/opengraph-image' ||
    path === '/twitter-image' ||
    /\.(svg|png|jpg|jpeg|gif|webp|ico|webmanifest|txt|xml|js|css)$/i.test(path);

  if (isStaticAsset) {
    return supabaseResponse;
  }

  if (path === '/not-found' || path === '/_not-found') {
    return withCsp(supabaseResponse);
  }

  // ----------------------------------------------------------------------------
  // 2. CRON JOBS (Secret-protected via Bearer CRON_SECRET, constant-time compare)
  // ----------------------------------------------------------------------------
  if (path === '/api/cron' || path.startsWith('/api/cron/')) {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get('authorization') || '';

    if (!cronSecret || !constantTimeCompare(authHeader, `Bearer ${cronSecret}`)) {
      return withCsp(
        NextResponse.json(
          { error: 'Unauthorized: Missing or invalid cron authentication secret' },
          { status: 401 }
        )
      );
    }
    return withCsp(supabaseResponse);
  }

  // ----------------------------------------------------------------------------
  // 3. WEBHOOKS (Bypass session check; route handlers verify cryptographic signatures)
  // ----------------------------------------------------------------------------
  if (
    path === '/api/webhooks' ||
    path.startsWith('/api/webhooks/') ||
    path === '/api/payments/webhook'
  ) {
    return withCsp(supabaseResponse);
  }

  // ----------------------------------------------------------------------------
  // 4. EXTERNAL BRAND APPROVAL PORTAL (Tokenized, public, IP rate-limited, noindex)
  // ----------------------------------------------------------------------------
  if (path.startsWith('/portal/')) {
    const clientIp = extractClientIpFromHeaders(request.headers);

    const rl = await rateLimitPortal(clientIp);
    if (!rl.success) {
      return withCsp(createRateLimitResponse(rl, 'Too many requests. Please wait a moment before trying again.'));
    }

    supabaseResponse.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    supabaseResponse.headers.set('Referrer-Policy', 'no-referrer');
    return withCsp(supabaseResponse);
  }

  // ----------------------------------------------------------------------------
  // 5. PUBLIC MARKETING, FREE TOOLS, & CREATOR PROFILES (Exact & safe matching)
  // ----------------------------------------------------------------------------
  const cleanPath = path.replace(/\/+$/, '') || '/';
  const isPublicMarketingPage =
    cleanPath === '/' ||
    cleanPath === '/demo' ||
    cleanPath === '/install' ||
    cleanPath === '/security' ||
    cleanPath === '/terms' ||
    cleanPath === '/privacy' ||
    cleanPath === '/contact' ||
    cleanPath === '/api/contact' ||
    cleanPath === '/api/health' ||
    cleanPath === '/refund-cancellation' ||
    cleanPath === '/design-system' ||
    cleanPath === '/offline';

  // Strict prefix check: '/tools' or '/tools/*', never loose partials
  const isPublicToolRoute = cleanPath === '/tools' || path.startsWith('/tools/');

  // Strict prefix check: '/u/*' or exact '/u', never loose '/users' or '/upgrade'
  const isPublicCreatorProfile = cleanPath === '/u' || path.startsWith('/u/');

  // Auth callbacks (OAuth & magic links) - Strict 10 req/min IP rate limiting
  const isAuthCallback = cleanPath === '/callback' || path.startsWith('/auth/callback');
  if (isAuthCallback) {
    const clientIp = extractClientIpFromHeaders(request.headers);
    const rl = await rateLimitAuthCallback(clientIp);
    if (!rl.success) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('error', 'rate_limited');
      return withCsp(NextResponse.redirect(loginUrl));
    }
    return withCsp(supabaseResponse);
  }

  if (isPublicMarketingPage || isPublicToolRoute || isPublicCreatorProfile) {
    return withCsp(supabaseResponse);
  }

  // ----------------------------------------------------------------------------
  // 6. INITIALIZE SUPABASE SESSION CLIENT FOR AUTHENTICATED & ADMIN ROUTES
  // ----------------------------------------------------------------------------
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
    // If credentials are placeholder and this is a protected route, let the page render or handle gracefully
    return withCsp(supabaseResponse);
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // ----------------------------------------------------------------------------
  // 7. ADMIN AREA STEALTH 404 & SINGLE-OWNER GATE
  // All non-owner requests (logged-out, customers, forged tokens) to /admin/*
  // and /api/admin/* return an identical plain 404. Never 403, never redirect to login.
  // ----------------------------------------------------------------------------
  const isAdminRoute = path.startsWith('/admin') || path.startsWith('/api/admin');
  if (isAdminRoute) {
    const headerList = request.headers;
    const forwardedFor = headerList.get('x-forwarded-for');
    const clientIp = headerList.get('x-real-ip')?.trim() || (forwardedFor ? forwardedFor.split(',')[0].trim() : 'unknown');

    // 1. IP Allowlist (optional via ADMIN_ALLOWED_IPS, off by default)
    const allowedIpsRaw = process.env.ADMIN_ALLOWED_IPS?.trim();
    if (allowedIpsRaw) {
      const allowedIps = allowedIpsRaw.split(',').map((ip) => ip.trim()).filter(Boolean);
      if (allowedIps.length > 0 && !allowedIps.includes(clientIp)) {
        return withCsp(NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 }));
      }
    }

    // 2. Strict rate-limiting for admin scanning / attempts
    const rateLimit = await rateLimitAdmin(clientIp);
    if (!rateLimit.success) {
      return withCsp(NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 }));
    }

    // 3. Same-origin & strict method check for /api/admin/*
    if (path.startsWith('/api/admin')) {
      if (request.method !== 'GET' && request.method !== 'POST') {
        return withCsp(NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 }));
      }
      if (request.method === 'POST') {
        const origin = headerList.get('origin');
        const expectedOrigin = request.nextUrl.origin;
        if (origin && origin !== expectedOrigin) {
          return withCsp(NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 }));
        }
      }
    }

    // 4. Fail-closed ownership check
    const configuredOwnerId = process.env.OWNER_USER_ID?.trim();
    if (!user || !configuredOwnerId || user.id !== configuredOwnerId) {
      console.warn(
        `[SECURITY AUDIT] Unauthorized request to admin area from IP: ${clientIp} on path: ${path}`
      );

      return withCsp(NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 }));
    }

    // 5. Verified Owner: Check AAL2 MFA & Admin Session Limits
    if (path === '/admin/verify-mfa') {
      return withCsp(supabaseResponse);
    }

    const cookieName = getAdminSessionCookieName();
    const rawCookie = request.cookies.get(cookieName)?.value;
    const payload = unsealAdminSession(rawCookie);
    const sessionValidation = validateAdminSession(payload);

    if (!sessionValidation.valid || !sessionValidation.session) {
      if (path.startsWith('/api/admin')) {
        return withCsp(NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 }));
      }
      const mfaUrl = request.nextUrl.clone();
      mfaUrl.pathname = '/admin/verify-mfa';
      return withCsp(NextResponse.redirect(mfaUrl));
    }

    // Refresh sliding idle timeout (as long as under 4h cap)
    const refreshedPayload = touchAdminSession(sessionValidation.session);
    const refreshedCiphertext = sealAdminSession(refreshedPayload);
    const cookieOptions = getAdminSessionCookieOptions();

    supabaseResponse.cookies.set(cookieName, refreshedCiphertext, cookieOptions);
    return withCsp(supabaseResponse);
  }

  // ----------------------------------------------------------------------------
  // 8. AUTHENTICATION PAGES (/login, /signup, /forgot-password, /update-password, /auth/confirm-email)
  // ----------------------------------------------------------------------------
  const isAuthPage =
    path.startsWith('/login') ||
    path.startsWith('/signup') ||
    path.startsWith('/forgot-password') ||
    path.startsWith('/update-password') ||
    path.startsWith('/auth/confirm-email');

  // Authenticated and confirmed users on login/signup get redirected to dashboard
  if (
    user &&
    (path.startsWith('/login') || path.startsWith('/signup') || path.startsWith('/forgot-password'))
  ) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return withCsp(NextResponse.redirect(url));
  }

  // Allow unauthenticated visitors to view login/signup
  if (isAuthPage) {
    return withCsp(supabaseResponse);
  }

  // ----------------------------------------------------------------------------
  // 9. PROTECTED CREATOR ROUTES (/dashboard, /deals, /invoices, /studio, /checkout, etc.)
  // ----------------------------------------------------------------------------
  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    // Preserve full path and search parameters (e.g. /checkout?plan=pro&billing=yearly)
    const fullTarget = path + (request.nextUrl.search || '');
    url.searchParams.set('redirectTo', fullTarget);
    return withCsp(NextResponse.redirect(url));
  }

  // Enforce email confirmation before dashboard access in production
  if (
    user &&
    !user.email_confirmed_at &&
    process.env.NODE_ENV === 'production' &&
    !path.startsWith('/auth/confirm-email')
  ) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth/confirm-email';
    return withCsp(NextResponse.redirect(url));
  }

  return withCsp(supabaseResponse);
}
