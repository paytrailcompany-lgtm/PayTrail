import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/lib/types/database';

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

