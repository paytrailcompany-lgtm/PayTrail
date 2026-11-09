import { NextResponse, type NextRequest } from 'next/server';
import { submitContactInquiryAction, type ContactInquiryInput } from '@/app/contact/actions';

/**
 * Dedicated Public Contact Desk API Route
 *
 * Provides a stable HTTP endpoint (/api/contact) for the contact form,
 * ensuring public inquiries work reliably across application deployments
 * without Server Action hash mismatch issues.
 */
export async function POST(request: NextRequest) {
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
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json(
      {
        success: false,
        error: 'Unable to process your request. Please try again or reach out on WhatsApp.',
        details: process.env.NODE_ENV !== 'production' ? message : undefined,
      },
      { status: 500 }
    );
  }
}
