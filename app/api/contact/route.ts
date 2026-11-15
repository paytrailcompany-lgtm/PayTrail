import { NextResponse, type NextRequest } from 'next/server';
import { submitContactInquiryAction, type ContactInquiryInput } from '@/app/contact/actions';
import {
  buildStrictCorsHeaders,
  getEffectiveRequestOrigin,
  resolveAllowedCorsOrigin,
} from '@/lib/security/cors';

/**
 * Explicit CORS preflight handler (no wildcard * or credential reflection).
 */
export async function OPTIONS(request: NextRequest) {
  const originHeader = request.headers.get('origin');
  const effectiveOrigin = getEffectiveRequestOrigin(request);
  const corsHeaders = buildStrictCorsHeaders(originHeader, effectiveOrigin, 'POST, OPTIONS');

  if (originHeader && !resolveAllowedCorsOrigin(originHeader, effectiveOrigin)) {
    return new NextResponse(null, { status: 403, headers: corsHeaders });
  }

  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

/**
 * Dedicated Public Contact Desk API Route
 *
 * Enforces strict first-party Origin verification, Turnstile bot verification,
 * Upstash Redis rate limiting (returning proper HTTP 429 + Retry-After), and Zod validation.
 */
export async function POST(request: NextRequest) {
  const originHeader = request.headers.get('origin');
  const effectiveOrigin = getEffectiveRequestOrigin(request);
  const corsHeaders = buildStrictCorsHeaders(originHeader, effectiveOrigin, 'POST, OPTIONS');

  if (originHeader && !resolveAllowedCorsOrigin(originHeader, effectiveOrigin)) {
    return NextResponse.json(
      {
        success: false,
        error: 'Cross-origin request rejected.',
      },
      { status: 403, headers: corsHeaders }
    );
  }

  try {
    const rawBody = await request.json();
    const input: ContactInquiryInput = {
      name: typeof rawBody.name === 'string' ? rawBody.name : '',
      email: typeof rawBody.email === 'string' ? rawBody.email : '',
      topic: rawBody.topic,
      message: typeof rawBody.message === 'string' ? rawBody.message : '',
      honeypot: typeof rawBody.honeypot === 'string' ? rawBody.honeypot : undefined,
      turnstileToken: typeof rawBody.turnstileToken === 'string' ? rawBody.turnstileToken : undefined,
    };

    const result = await submitContactInquiryAction(input);
    const status = result.success ? 200 : result.rateLimited ? 429 : 400;
    const responseHeaders: Record<string, string> = { ...corsHeaders };

    if (result.rateLimited) {
      responseHeaders['Retry-After'] = String(result.retryAfterSeconds ?? 60);
      responseHeaders['X-RateLimit-Remaining'] = '0';
    }

    return NextResponse.json(result, { status, headers: responseHeaders });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json(
      {
        success: false,
        error: 'Unable to process your request. Please try again or reach out on WhatsApp.',
        details: process.env.NODE_ENV !== 'production' ? message : undefined,
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
