'use server';

import crypto from 'crypto';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { checkRateLimit } from '@/lib/security/ratelimit';
import { verifyTurnstileToken, isTurnstileConfigured } from '@/lib/security/turnstile';
import { escapeHtml } from '@/lib/security/sanitize';
import { siteConfig } from '@/lib/site-config';
import { Resend } from 'resend';
import { logger } from '@/lib/logger';
import {
  contactInquirySchema,
  type ContactInquiryInput,
  type ContactActionResult,
  TOPIC_LABELS,
} from '@/lib/validations/contact';

export type { ContactInquiryInput, ContactActionResult };

/**
 * Server Action: Submit Contact Inquiry
 *
 * Security controls:
 * 1. Zod schema validation
 * 2. Anti-spam honeypot detection (silent discard)
 * 3. Cloudflare Turnstile token validation
 * 4. Dual rate limiting: 5/hr per IP, 3/hr per email (Upstash Redis with fail-closed in prod)
 * 5. HTML escaping of text inputs
 * 6. Audit logging into public.support_inquiries
 * 7. Resend notification to OWNER_NOTIFY_EMAIL with user Reply-To
 * 8. Resend confirmation receipt to user
 */
export async function submitContactInquiryAction(
  rawInput: ContactInquiryInput
): Promise<ContactActionResult> {
  try {
    // 1. Zod Validation
    const parsed = contactInquirySchema.safeParse(rawInput);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as string;
        if (field && !fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      }
      return {
        success: false,
        error: 'Please correct the highlighted fields.',
        fieldErrors,
      };
    }

    const { name, email, topic, message, honeypot, turnstileToken } = parsed.data;

    // 2. Anti-Spam Honeypot: if filled, bots fall into the trap.
    // Silently return success without saving or emailing.
    if (honeypot && honeypot.trim().length > 0) {
      logger.warn('Contact form honeypot triggered by bot', { honeypot });
      return { success: true };
    }

    // Extract client IP
    const headerList = await headers();
    const forwardedFor = headerList.get('x-forwarded-for');
    const remoteIp = forwardedFor
      ? forwardedFor.split(',')[0].trim()
      : headerList.get('x-real-ip') || '127.0.0.1';

    // 3. Cloudflare Turnstile Bot Protection
    const turnstileConfigured = isTurnstileConfigured();
    if (turnstileConfigured || turnstileToken) {
      const turnstileResult = await verifyTurnstileToken(turnstileToken || '', remoteIp);
      if (!turnstileResult.success) {
        return {
          success: false,
          error: 'Bot verification failed. Please complete the security challenge.',
        };
      }
    }

    // 4. Dual Rate Limiting (5 per IP / hr, 3 per email / hr)
    const ipHash = crypto.createHash('sha256').update(remoteIp).digest('hex').substring(0, 16);
    const emailHash = crypto.createHash('sha256').update(email.toLowerCase()).digest('hex').substring(0, 16);

    const hasUpstash = Boolean(
      process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    );

    const ipLimit = await checkRateLimit(`inquiry_ip:${ipHash}`, 5, 3600, { isSensitive: hasUpstash });
    if (!ipLimit.success) {
      return {
        success: false,
        error: 'Too many requests from your connection. Please wait before submitting another message.',
      };
    }

    const emailLimit = await checkRateLimit(`inquiry_email:${emailHash}`, 3, 3600, { isSensitive: hasUpstash });
    if (!emailLimit.success) {
      return {
        success: false,
        error: 'Too many support requests submitted for this email address. Please allow our team time to reply.',
      };
    }

  // 5. Input Sanitization
  const cleanName = escapeHtml(name.trim());
  const cleanMessage = escapeHtml(message.trim());
  const topicLabel = TOPIC_LABELS[topic] || topic;
  const inquirySubject = `[${topicLabel}] Support Request from ${cleanName}`;

  // 6. Check authenticated creator context
  let currentUserId: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user?.id) {
      currentUserId = user.id;
    }
  } catch {
    // Visitor is unauthenticated
  }

  // 7. Insert inquiry into public.support_inquiries
  let ticketId: string = crypto.randomUUID();
  let submissionTimestamp: string = new Date().toISOString();

  try {
    let clientToUse: ReturnType<typeof createServiceClient> | Awaited<ReturnType<typeof createClient>> | null = null;
    try {
      clientToUse = createServiceClient();
    } catch {
      // If service role secret is unconfigured, fall back to anon server client
      clientToUse = await createClient();
    }

    if (clientToUse) {
      const { data: record, error: dbError } = await clientToUse
        .from('support_inquiries')
        .insert({
          user_id: currentUserId,
          name: cleanName,
          email: email.toLowerCase().trim(),
          subject: inquirySubject,
          message: cleanMessage,
          status: 'open',
        })
        .select('id, created_at')
        .single();

      if (record?.id) {
        ticketId = record.id;
        submissionTimestamp = record.created_at;
      } else if (dbError) {
        logger.warn('Could not insert support inquiry into Supabase, proceeding with notification', {
          dbErrorCode: dbError.code,
        });
      }
    }
  } catch (dbEx: unknown) {
    const msg = dbEx instanceof Error ? dbEx.message : String(dbEx);
    logger.warn('Database logging skipped for contact inquiry', { error: msg });
  }

  // 8. Email Notifications via Resend
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || 'PayTrail Support <onboarding@resend.dev>';
  const ownerNotifyEmail =
    process.env.OWNER_NOTIFY_EMAIL?.trim() ||
    process.env.OWNER_EMAIL?.trim() ||
    siteConfig.supportEmail;

  if (resendApiKey && !resendApiKey.includes('placeholder')) {
    try {
      const resend = new Resend(resendApiKey);

      const sendWithFallback = async (
        payload: Parameters<typeof resend.emails.send>[0],
        label: string
      ) => {
        const res = await resend.emails.send(payload);
        if (res?.error) {
          logger.warn(`Resend ${label} failed with sender ${payload.from}: ${res.error.message}`);
          const sandboxFrom = 'PayTrail Support <onboarding@resend.dev>';
          if (payload.from !== sandboxFrom) {
            const retryRes = await resend.emails.send({
              ...payload,
              from: sandboxFrom,
            });
            if (retryRes?.error) {
              logger.error(`Resend ${label} fallback also failed: ${retryRes.error.message}`);
            }
          }
        }
      };

      // A. Alert Owner of new inquiry
      if (ownerNotifyEmail) {
        await sendWithFallback(
          {
            from: fromEmail,
            to: [ownerNotifyEmail],
            replyTo: email, // Owner can hit reply in inbox to contact submitter directly
            subject: `[PayTrail Support] [${topicLabel}] ${cleanName}`,
            text: [
              `New Support Inquiry Received:`,
              `----------------------------------------`,
              `Ticket ID: ${ticketId}`,
              `Name: ${cleanName}`,
              `Email: ${email}`,
              `Topic: ${topicLabel}`,
              `Submitted At: ${submissionTimestamp}`,
              `User ID: ${currentUserId || 'Visitor (Logged out)'}`,
              `----------------------------------------`,
              `Message:`,
              cleanMessage,
              `----------------------------------------`,
              `Reply directly to this email or manage in owner inbox at /admin/support`,
            ].join('\n'),
            html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #111;">
              <div style="border-bottom: 2px solid #FF5A1F; padding-bottom: 12px; margin-bottom: 20px;">
                <h2 style="margin: 0; color: #111; font-size: 20px;">New Support Inquiry</h2>
                <p style="margin: 4px 0 0; font-size: 13px; color: #666;">PayTrail Support Desk Ticket</p>
              </div>

              <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
                <tr><td style="padding: 6px 0; color: #666; width: 120px;"><strong>Ticket ID:</strong></td><td>${ticketId}</td></tr>
                <tr><td style="padding: 6px 0; color: #666;"><strong>From:</strong></td><td>${cleanName} &lt;${email}&gt;</td></tr>
                <tr><td style="padding: 6px 0; color: #666;"><strong>Topic:</strong></td><td><span style="display: inline-block; padding: 2px 8px; border-radius: 4px; background: #FF5A1F15; color: #FF5A1F; font-weight: bold;">${topicLabel}</span></td></tr>
                <tr><td style="padding: 6px 0; color: #666;"><strong>Account:</strong></td><td>${currentUserId ? `Registered Creator (${currentUserId})` : 'Public Visitor'}</td></tr>
                <tr><td style="padding: 6px 0; color: #666;"><strong>Received:</strong></td><td>${submissionTimestamp}</td></tr>
              </table>

              <div style="background: #f9f9f9; border-left: 3px solid #FF5A1F; padding: 16px; border-radius: 4px; margin-bottom: 24px;">
                <h4 style="margin: 0 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px; color: #555;">Message Content:</h4>
                <div style="white-space: pre-wrap; font-size: 14px; line-height: 1.6; color: #222;">${cleanMessage}</div>
              </div>

              <p style="font-size: 12px; color: #888; border-top: 1px solid #eee; padding-top: 16px;">
                You can reply directly to this email to reach <strong>${email}</strong>, or view all inquiries in your <a href="https://paytrail.today/admin/support" style="color: #FF5A1F;">Owner Support Desk</a>.
              </p>
            </div>
          `,
          },
          'owner-alert'
        );
      }

      // B. Auto-reply confirmation to submitter
      await sendWithFallback(
        {
          from: fromEmail,
          to: [email],
          replyTo: siteConfig.supportEmail || undefined,
          subject: `We've received your message — ${siteConfig.productName} Support`,
          text: [
            `Hi ${cleanName},`,
            ``,
            `Thank you for contacting ${siteConfig.productName}. We have received your inquiry regarding "${topicLabel}".`,
            ``,
            `Ticket ID: ${ticketId}`,
            `Response Time: ${siteConfig.responseTimeNote}`,
            `Support Hours: ${siteConfig.supportHours}`,
            ``,
            `Our support team is reviewing your message and will get back to you shortly.`,
            ``,
            `Best regards,`,
            `${siteConfig.productName} Support Team`,
            siteConfig.businessName,
          ].join('\n'),
          html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111;">
            <h2 style="color: #FF5A1F; margin-top: 0;">We've received your message</h2>
            <p style="font-size: 14px; line-height: 1.6;">Hi ${cleanName},</p>
            <p style="font-size: 14px; line-height: 1.6;">
              Thank you for reaching out to <strong>${siteConfig.productName}</strong>. Your support ticket has been registered.
            </p>

            <div style="background: #FAF7F2; border: 1px solid #E5E0D8; border-radius: 8px; padding: 16px; margin: 20px 0; font-size: 13px;">
              <p style="margin: 0 0 6px;"><strong>Ticket Reference:</strong> <code style="font-family: monospace;">${ticketId}</code></p>
              <p style="margin: 0 0 6px;"><strong>Topic:</strong> ${topicLabel}</p>
              <p style="margin: 0 0 6px;"><strong>Expected Response:</strong> ${siteConfig.responseTimeNote}</p>
              <p style="margin: 0;"><strong>Support Hours:</strong> ${siteConfig.supportHours}</p>
            </div>

            <p style="font-size: 13px; line-height: 1.6; color: #555;">
              If your request is urgent, you can also reach us via WhatsApp or check our self-service guides.
            </p>

            <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
            <p style="font-size: 11px; color: #888; margin: 0;">
              &copy; ${new Date().getFullYear()} ${siteConfig.businessName}. All rights reserved.
            </p>
          </div>
        `,
        },
        'submitter-receipt'
      );
    } catch (emailErr) {
      const emailErrMsg = emailErr instanceof Error ? emailErr.message : String(emailErr);
      logger.error(`Failed to dispatch contact inquiry emails via Resend: ${emailErrMsg}`);
      // Do not fail the submission if email dispatch fails, since the inquiry is already safely saved in DB
    }
  }

    return {
      success: true,
      ticketId,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    logger.error(`Unexpected error in submitContactInquiryAction: ${errorMsg}`);
    return {
      success: false,
      error: 'An unexpected error occurred while sending your message. Please try again or reach out on WhatsApp.',
    };
  }
}
