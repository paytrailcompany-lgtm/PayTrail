import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sanitizeRedirectUrl } from '@/lib/security/redirect';
import { authCallbackQuerySchema } from '@/lib/validations/common';
import {
  rateLimitAuthCallback,
  createRateLimitResponse,
  extractClientIpFromHeaders,
} from '@/lib/security/ratelimit';

export async function GET(request: Request) {
  const clientIp = extractClientIpFromHeaders(request.headers);
  const rl = await rateLimitAuthCallback(clientIp);
  if (!rl.success) {
    return createRateLimitResponse(
      rl,
      'Too many authentication verification attempts. Please wait a moment before trying again.'
    );
  }

  const { searchParams, origin } = new URL(request.url);
  const queryValidation = authCallbackQuerySchema.safeParse(Object.fromEntries(searchParams.entries()));
  if (!queryValidation.success) {
    return NextResponse.json(
      {
        error: 'Bad Request: Invalid query parameters.',
        details: queryValidation.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const code = queryValidation.data.code;
  const safeNext = sanitizeRedirectUrl(queryValidation.data.next, '/dashboard');

  if (code) {
    const supabase = await createClient();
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

