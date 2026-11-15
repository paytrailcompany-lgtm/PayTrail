import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { sanitizeRedirectUrl } from '@/lib/security/redirect';
import { authCallbackQuerySchema } from '@/lib/validations/common';
import {
  rateLimitAuthCallback,
  extractClientIpFromHeaders,
} from '@/lib/security/ratelimit';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const searchParams = url.searchParams;

  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim();
  const host = forwardedHost || request.headers.get('host')?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const rawProto = forwardedProto || url.protocol.replace(/:$/, '') || 'https';
  const proto = rawProto === 'http' || rawProto === 'https' ? rawProto : 'https';
  const origin = host ? `${proto}://${host}` : url.origin;

  const clientIp = extractClientIpFromHeaders(request.headers);
  const rl = await rateLimitAuthCallback(clientIp);
  if (!rl.success) {
    const loginUrl = new URL('/login', origin);
    loginUrl.searchParams.set('error', 'rate_limited');
    return NextResponse.redirect(loginUrl);
  }

  const queryValidation = authCallbackQuerySchema.safeParse(Object.fromEntries(searchParams.entries()));
  if (!queryValidation.success) {
    const loginUrl = new URL('/login', origin);
    loginUrl.searchParams.set('error', 'invalid_callback_params');
    return NextResponse.redirect(loginUrl);
  }

  const { code, next, error: authError, token_hash, type } = queryValidation.data;

  // Handle provider-level error (e.g. user cancelled Google OAuth consent)
  if (authError) {
    const loginUrl = new URL('/login', origin);
    loginUrl.searchParams.set('error', authError === 'access_denied' ? 'access_denied' : 'oauth_error');
    return NextResponse.redirect(loginUrl);
  }

  const safeNext = sanitizeRedirectUrl(next, '/dashboard');
  const supabase = await createClient();

  // 1. Email OTP / Verification / Recovery via token_hash
  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type: type as EmailOtpType,
      token_hash,
    });

    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  // 2. PKCE Authorization Code Exchange (Google OAuth, etc.)
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Check if user has completed onboarding
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && safeNext !== '/update-password') {
        const { data: profile } = await supabase
          .from('profiles')
          .select('onboarding_completed')
          .eq('id', user.id)
          .single();

        if (!profile || !profile.onboarding_completed) {
          return NextResponse.redirect(`${origin}/onboarding`);
        }
      }

      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  // Return to login with error
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}

