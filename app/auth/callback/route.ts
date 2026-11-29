import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { sanitizeRedirectUrl } from '@/lib/security/redirect';
import { authCallbackQuerySchema } from '@/lib/validations/common';
import {
  rateLimitAuthCallback,
  extractClientIpFromHeaders,
} from '@/lib/security/ratelimit';
import { logger } from '@/lib/logger';

export async function GET(request: Request) {
  let origin = 'https://paytrail.online';

  try {
    const url = new URL(request.url);
    const searchParams = url.searchParams;

    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim();
    const host = forwardedHost || request.headers.get('host')?.trim();
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
    const rawProto = forwardedProto || url.protocol.replace(/:$/, '') || 'https';
    const proto = rawProto === 'http' || rawProto === 'https' ? rawProto : 'https';
    origin = host ? `${proto}://${host}` : url.origin;

    // 1. Rate Limiting on Auth Callback
    try {
      const clientIp = extractClientIpFromHeaders(request.headers);
      const rl = await rateLimitAuthCallback(clientIp);
      if (!rl.success) {
        const loginUrl = new URL('/login', origin);
        loginUrl.searchParams.set('error', 'rate_limited');
        return NextResponse.redirect(loginUrl);
      }
    } catch (rlErr) {
      logger.warn('Rate limiting check warning on auth callback, allowing auth attempt', rlErr);
    }

    // 2. Query Validation with graceful fallback for additional provider params
    const rawParams = Object.fromEntries(searchParams.entries());
    const queryValidation = authCallbackQuerySchema.safeParse(rawParams);

    const code = searchParams.get('code')?.trim() || queryValidation.data?.code;
    const rawNext = searchParams.get('next')?.trim() || queryValidation.data?.next;
    const authError = searchParams.get('error')?.trim() || queryValidation.data?.error;
    const token_hash = searchParams.get('token_hash')?.trim() || queryValidation.data?.token_hash;
    const type = (searchParams.get('type')?.trim() || queryValidation.data?.type) as EmailOtpType | undefined;

    // Handle provider-level error (e.g. user cancelled Google OAuth consent)
    if (authError) {
      const loginUrl = new URL('/login', origin);
      loginUrl.searchParams.set('error', authError === 'access_denied' ? 'access_denied' : 'oauth_error');
      return NextResponse.redirect(loginUrl);
    }

    if (!code && !token_hash) {
      const loginUrl = new URL('/login', origin);
      loginUrl.searchParams.set('error', 'invalid_callback_params');
      return NextResponse.redirect(loginUrl);
    }

    const safeNext = sanitizeRedirectUrl(rawNext, '/dashboard');
    const supabase = await createClient();

    // 3. Email OTP / Verification / Recovery via token_hash
    if (token_hash && type) {
      const { error: otpError } = await supabase.auth.verifyOtp({
        type,
        token_hash,
      });

      if (!otpError) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      } else {
        logger.warn('Failed to verify OTP token in auth callback', otpError);
      }
    }

    // 4. PKCE Authorization Code Exchange (Google OAuth, etc.)
    if (code) {
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

      if (!exchangeError) {
        // Check if user has completed onboarding
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (user && safeNext !== '/update-password') {
            const { data: profile } = await supabase
              .from('profiles')
              .select('onboarding_completed')
              .eq('id', user.id)
              .maybeSingle();

            if (!profile || !profile.onboarding_completed) {
              return NextResponse.redirect(`${origin}/onboarding`);
            }
          }
        } catch (profileErr) {
          logger.warn('Failed to resolve profile onboarding status in auth callback', profileErr);
        }

        return NextResponse.redirect(`${origin}${safeNext}`);
      } else {
        logger.error('Failed to exchange code for session in auth callback', {
          error: exchangeError.message,
          status: exchangeError.status,
        });
      }
    }

    // Return to login with error
    try {
      return NextResponse.redirect(new URL('/login?error=auth_callback_failed', origin));
    } catch {
      return NextResponse.redirect('https://paytrail.online/login?error=auth_callback_failed');
    }
  } catch (err) {
    logger.error('Unhandled exception in auth callback route handler', err);
    try {
      return NextResponse.redirect(new URL('/login?error=auth_callback_failed', origin));
    } catch {
      return NextResponse.redirect('https://paytrail.online/login?error=auth_callback_failed');
    }
  }
}
