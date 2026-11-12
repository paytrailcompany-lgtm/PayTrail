'use server';

import crypto from 'crypto';
import { headers } from 'next/headers';
import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase/service';
import { checkRateLimit } from '@/lib/security/ratelimit';
import { verifyTurnstileToken } from '@/lib/security/turnstile';
import { sendWorkInquiryEmail } from '@/lib/resend';
import {
  workInquirySchema,
  abuseReportSchema,
  type WorkInquiryInput,
  type AbuseReportInput,
} from '@/lib/validations/get-paid';

export interface ActionResponse {
  success: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  error?: string;
}

/**
 * Submits a collaboration inquiry to a creator from their public Get Paid link.
 * Protected by Cloudflare Turnstile bot verification and sliding window IP rate limiting.
 */
const workInquirySubmissionSchema = workInquirySchema
  .extend({
    handle: z.string().trim().min(3, 'Invalid creator handle.').max(60),
  })
  .strict();

export async function submitWorkInquiryAction(
  input: WorkInquiryInput & { handle: string }
): Promise<ActionResponse> {
  const headerList = await headers();
  const ip =
    headerList.get('x-real-ip')?.trim() ||
    headerList.get('x-forwarded-for')?.split(',')[0].trim() ||
    '127.0.0.1';

  // 1. Sliding Window IP Rate Limit (Max 5 inquiries per hour per IP)
  const rateLimitResult = await checkRateLimit(`inquiry_${ip}`, 5, 3600);
  if (!rateLimitResult.success) {
    return {
      success: false,
      error: 'You have sent multiple inquiries recently. Please wait a while before sending another.',
    };
  }

  // 2. Validate Input Fields strictly with Zod
  const validation = workInquirySubmissionSchema.safeParse(input);
  if (!validation.success) {
    return {
      success: false,
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please fix the highlighted fields in the inquiry form.',
    };
  }

  const cleanHandle = validation.data.handle.toLowerCase();
  if (!cleanHandle) {
    return { success: false, error: 'Invalid creator handle.' };
  }

  // 3. Bot Protection: Verify Turnstile Token
  const botCheck = await verifyTurnstileToken(validation.data.turnstileToken, ip);
  if (!botCheck.success) {
    return {
      success: false,
      error: 'Bot protection check failed. Please refresh the page and complete the verification.',
    };
  }

  // 4. Query Creator Link Page via privileged server client (with zero private field leakage)
  const serviceClient = createServiceClient();
  const { data: linkPage, error: pageError } = await serviceClient
    .from('creator_link_pages')
    .select('user_id, display_name, handle, is_enabled')
    .eq('handle', cleanHandle)
    .maybeSingle();

  if (pageError || !linkPage || !linkPage.is_enabled) {
    return {
      success: false,
      error: 'This creator profile is either inactive or does not exist.',
    };
  }

  // 5. Look up creator email securely using Service Client (never exposed to public)
  try {
    const { data: authUser, error: authError } = await serviceClient.auth.admin.getUserById(
      linkPage.user_id
    );

    if (authError || !authUser?.user?.email) {
      return {
        success: false,
        error: 'Creator messaging destination could not be resolved.',
      };
    }

    // 6. Send Inquiry Email via Resend
    const emailResult = await sendWorkInquiryEmail({
      creatorEmail: authUser.user.email,
      creatorName: linkPage.display_name,
      creatorHandle: linkPage.handle,
      brandName: validation.data.brandName,
      contactName: validation.data.contactName,
      contactEmail: validation.data.contactEmail,
      budgetINR: validation.data.budgetINR,
      message: validation.data.message,
    });

    if (!emailResult.success) {
      return {
        success: false,
        error: emailResult.error || 'Failed to dispatch inquiry email. Please try again.',
      };
    }

    return {
      success: true,
      message: 'Your inquiry has been sent directly to the creator! They will review your brief and reply via email.',
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: 'An internal error occurred while processing your message.',
    };
  }
}

/**
 * Reports abuse or impersonation on a public creator link page.
 * Securely hashes the reporter's IP to prevent unhashed IP storage.
 */
export async function reportLinkPageAbuseAction(
  input: AbuseReportInput
): Promise<ActionResponse> {
  const headerList = await headers();
  const ip =
    headerList.get('x-real-ip')?.trim() ||
    headerList.get('x-forwarded-for')?.split(',')[0].trim() ||
    '127.0.0.1';

  // Rate limit abuse submissions (Max 5 per hour per IP)
  const rateLimitResult = await checkRateLimit(`abuse_rep_${ip}`, 5, 3600);
  if (!rateLimitResult.success) {
    return {
      success: false,
      error: 'Too many reports submitted. Please wait before submitting another report.',
    };
  }

  const validation = abuseReportSchema.safeParse(input);
  if (!validation.success) {
    return {
      success: false,
      error: 'Please fill in all required fields.',
    };
  }

  const ipHash = crypto.createHash('sha256').update(ip).digest('hex');

  const serviceClient = createServiceClient();
  const { error: insertError } = await serviceClient.from('link_page_abuse_reports').insert({
    handle: validation.data.handle.toLowerCase().trim(),
    reason: validation.data.reason,
    details: validation.data.details || null,
    reporter_ip_hash: ipHash,
  });

  if (insertError) {
    return {
      success: false,
      error: 'Could not record your report. Please try again later.',
    };
  }

  return {
    success: true,
    message: 'Thank you. Our Trust & Safety team has received your report for review.',
  };
}

/**
 * Atomically increments public view count for a creator's link page.
 */
export async function incrementLinkPageViewAction(handle: string): Promise<void> {
  if (!handle) return;
  const cleanHandle = handle.toLowerCase().trim();
  if (!cleanHandle || cleanHandle.length > 60) return;

  try {
    const headerList = await headers();
    const ip =
      headerList.get('x-real-ip')?.trim() ||
      headerList.get('x-forwarded-for')?.split(',')[0].trim() ||
      'unknown';
    const rl = await checkRateLimit(`link_view:${ip}:${cleanHandle}`, 30, 60, {
      isSensitive: false,
    });
    if (!rl.success) return;

    const serviceClient = createServiceClient();
    await serviceClient.rpc('increment_link_page_views', {
      p_handle: cleanHandle,
    });
  } catch {
    // View counter errors are intentionally ignored to keep page visits uninterrupted
  }
}
