import 'server-only';

import { Resend } from 'resend';
import { sendWhatsAppTextMessage } from '@/lib/whatsapp/client';
import { logger, redactSensitiveData } from '@/lib/logger';
import { createServiceClient } from '@/lib/supabase/service';
import { hashIpForAudit } from '@/lib/dpdp/hashing';
import { escapeHtml, sanitizeEmailHeader } from '@/lib/security/sanitize';

export type AdminAlertType =
  | 'ADMIN_LOGIN_SUCCESS'
  | 'ADMIN_NEW_DEVICE_IP'
  | 'ADMIN_LOGIN_FAILED'
  | 'ADMIN_UNAUTHORIZED_ACCESS'
  | 'ADMIN_SETTINGS_CHANGED'
  | 'ADMIN_SENSITIVE_REVEAL'
  | 'ADMIN_VIEW_AS_ACTIVATED'
  | 'ADMIN_KILL_SWITCH_ARMED'
  | 'ADMIN_KILL_SWITCH_DISARMED'
  | 'ADMIN_PLAN_OVERRIDE'
  | 'RATE_LIMITER_MISCONFIGURED';

export interface AdminAlertPayload {
  type: AdminAlertType;
  severity: 'INFO' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  ip?: string;
  userAgent?: string;
  reason?: string;
  targetUser?: string;
  details?: Record<string, unknown>;
  timestamp?: string;
}

export interface AdminAlertDispatchResult {
  emailSent: boolean;
  whatsAppSent: boolean;
  summarized?: boolean;
  error?: string;
}

/**
 * In-memory / shared sliding summarizer for repeated high-frequency alerts
 * (e.g. unauthorized route scanning or repeated failed password attempts).
 */
const summaryStore = new Map<string, { count: number; firstAt: number; lastSentAt: number }>();
const SUMMARY_WINDOW_MS = 15 * 60 * 1000; // 15-minute aggregation window

/**
 * Checks whether an alert should be throttled and summarized to prevent inbox spamming.
 * Returns true if the alert should be suppressed (already sent initial notification and aggregating).
 */
export function checkAlertSummarization(alertKey: string): { shouldDispatch: boolean; count: number } {
  const now = Date.now();
  const entry = summaryStore.get(alertKey);

  if (!entry || now - entry.firstAt > SUMMARY_WINDOW_MS) {
    // Fresh window: dispatch initial alert
    summaryStore.set(alertKey, { count: 1, firstAt: now, lastSentAt: now });
    return { shouldDispatch: true, count: 1 };
  }

  entry.count += 1;

  // If aggregated count hits 5 or 10, dispatch a summarized rollup alert
  if (entry.count === 5 || entry.count === 15 || entry.count === 30) {
    entry.lastSentAt = now;
    return { shouldDispatch: true, count: entry.count };
  }

  // Otherwise suppress to avoid inbox flood
  return { shouldDispatch: false, count: entry.count };
}

/**
 * Resets summary store (for unit testing)
 */
export function resetAlertSummaryStore(): void {
  summaryStore.clear();
}

/**
 * Generates high-contrast, clean HTML for admin security alerts
 */
export function buildAdminAlertEmailHtml(payload: AdminAlertPayload, summaryCount?: number): {
  subject: string;
  html: string;
  text: string;
} {
  const subjectPrefix = payload.severity === 'CRITICAL' ? '🚨 [CRITICAL]' : payload.severity === 'HIGH' ? '⚠️ [HIGH]' : 'ℹ️ [NOTICE]';
  const subject = sanitizeEmailHeader(
    `${subjectPrefix} PayTrail Admin: ${payload.title}${summaryCount && summaryCount > 1 ? ` (${summaryCount} events)` : ''}`
  );

  const timeStr = payload.timestamp || new Date().toISOString();
  const safeDetails = redactSensitiveData(payload.details || {});
  const safeTitleHtml = escapeHtml(payload.title);
  const safeTypeHtml = escapeHtml(payload.type);
  const safeSeverityHtml = escapeHtml(payload.severity);
  const safeTimeHtml = escapeHtml(timeStr);
  const safeIpHtml = payload.ip ? escapeHtml(payload.ip) : '';
  const safeUserAgentHtml = payload.userAgent ? escapeHtml(payload.userAgent) : '';
  const safeTargetUserHtml = payload.targetUser ? escapeHtml(payload.targetUser) : '';
  const safeReasonHtml = payload.reason ? escapeHtml(payload.reason) : '';
  const safeDetailsHtml = escapeHtml(JSON.stringify(safeDetails, null, 2));

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 24px; background-color: #0A0A0A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #F2EFEA;">
        <div style="max-width: 560px; margin: 0 auto; background-color: #141414; border: 1px solid #27272A; border-radius: 16px; padding: 32px; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);">
          <div style="display: flex; align-items: center; margin-bottom: 24px;">
            <div style="background-color: ${payload.severity === 'CRITICAL' ? '#EF4444' : '#FF5A1F'}; width: 8px; height: 32px; border-radius: 4px; margin-right: 12px;"></div>
            <div>
              <h2 style="margin: 0; font-size: 18px; font-weight: 600; color: #FFFFFF;">${safeTitleHtml}</h2>
              <p style="margin: 4px 0 0 0; font-size: 12px; color: #A1A1AA; font-family: monospace;">Event: ${safeTypeHtml} | Severity: ${safeSeverityHtml}</p>
            </div>
          </div>

          ${summaryCount && summaryCount > 1 ? `
            <div style="background-color: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 8px; padding: 12px; margin-bottom: 20px;">
              <p style="margin: 0; font-size: 13px; color: #FCA5A5; font-weight: 500;">
                Aggregated Activity: <strong>${summaryCount} occurrences</strong> recorded within this 15-minute window.
              </p>
            </div>
          ` : ''}

          <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 24px;">
            <tr style="border-bottom: 1px solid #27272A;">
              <td style="padding: 10px 0; color: #71717A; width: 120px;">Timestamp</td>
              <td style="padding: 10px 0; color: #E4E4E7; font-family: monospace;">${safeTimeHtml}</td>
            </tr>
            ${safeIpHtml ? `
              <tr style="border-bottom: 1px solid #27272A;">
                <td style="padding: 10px 0; color: #71717A;">IP Address</td>
                <td style="padding: 10px 0; color: #E4E4E7; font-family: monospace;">${safeIpHtml}</td>
              </tr>
            ` : ''}
            ${safeUserAgentHtml ? `
              <tr style="border-bottom: 1px solid #27272A;">
                <td style="padding: 10px 0; color: #71717A;">User Agent</td>
                <td style="padding: 10px 0; color: #A1A1AA; font-size: 11px; word-break: break-all;">${safeUserAgentHtml}</td>
              </tr>
            ` : ''}
            ${safeTargetUserHtml ? `
              <tr style="border-bottom: 1px solid #27272A;">
                <td style="padding: 10px 0; color: #71717A;">Target User</td>
                <td style="padding: 10px 0; color: #E4E4E7; font-family: monospace;">${safeTargetUserHtml}</td>
              </tr>
            ` : ''}
            ${safeReasonHtml ? `
              <tr style="border-bottom: 1px solid #27272A;">
                <td style="padding: 10px 0; color: #71717A;">Reason / Context</td>
                <td style="padding: 10px 0; color: #E4E4E7;">${safeReasonHtml}</td>
              </tr>
            ` : ''}
          </table>

          ${Object.keys(safeDetails as Record<string, unknown>).length > 0 ? `
            <div style="background-color: #0A0A0A; border: 1px solid #27272A; border-radius: 8px; padding: 12px; margin-bottom: 24px;">
              <div style="font-size: 11px; color: #71717A; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.05em;">Metadata</div>
              <pre style="margin: 0; font-family: monospace; font-size: 11px; color: #A1A1AA; white-space: pre-wrap; word-break: break-all;">${safeDetailsHtml}</pre>
            </div>
          ` : ''}

          <div style="border-top: 1px solid #27272A; padding-top: 16px; font-size: 11px; color: #52525B; line-height: 1.5;">
            This is an automated high-priority notification dispatched to the PayTrail single-owner identity. If you did not perform this action, inspect the security card in your admin overview immediately.
          </div>
        </div>
      </body>
    </html>
  `.trim();

  const text = `
PayTrail Admin Security Alert: ${payload.title}
Event: ${payload.type}
Severity: ${payload.severity}
Time: ${timeStr}
${payload.ip ? `IP: ${payload.ip}\n` : ''}${payload.targetUser ? `Target User: ${payload.targetUser}\n` : ''}${payload.reason ? `Reason: ${payload.reason}\n` : ''}
Details: ${JSON.stringify(safeDetails)}
  `.trim();

  return { subject, html, text };
}

/**
 * Primary Multi-Channel Alert Dispatcher
 * Dispatches to Email (Resend) and WhatsApp (Meta WABA/Cloud API) when configured.
 */
export async function sendAdminSecurityAlert(payload: AdminAlertPayload): Promise<AdminAlertDispatchResult> {
  const isSpamProne = payload.type === 'ADMIN_UNAUTHORIZED_ACCESS' || payload.type === 'ADMIN_LOGIN_FAILED';
  const alertKey = `${payload.type}:${payload.ip || 'general'}`;

  let summaryCount = 1;
  if (isSpamProne) {
    const summarization = checkAlertSummarization(alertKey);
    if (!summarization.shouldDispatch) {
      return { emailSent: false, whatsAppSent: false, summarized: true };
    }
    summaryCount = summarization.count;
  }

  // 1. If unauthorized route scanning, persist to admin_blocked_attempts
  if (payload.type === 'ADMIN_UNAUTHORIZED_ACCESS' && payload.ip) {
    try {
      const supabase = createServiceClient();
      await supabase.from('admin_blocked_attempts').insert({
        ip_address: hashIpForAudit(payload.ip),
        attempt_type: 'unauthorized_route',
        path: (payload.details?.path as string) || '/admin',
        user_agent: payload.userAgent || null,
      });
    } catch (err) {
      logger.warn('[ALERT] Failed to persist blocked attempt to ledger', { err });
    }
  }

  let emailSent = false;
  let whatsAppSent = false;
  let dispatchError: string | undefined;

  // 2. Dispatch Email (Primary Channel)
  const ownerEmail = process.env.OWNER_EMAIL?.trim();
  const resendApiKey = process.env.RESEND_API_KEY;

  if (ownerEmail && resendApiKey && !resendApiKey.includes('placeholder')) {
    try {
      const resend = new Resend(resendApiKey);
      const fromEmail = process.env.RESEND_FROM_EMAIL || 'PayTrail Security <notifications@paytrail.online>';
      const emailContent = buildAdminAlertEmailHtml(payload, summaryCount);

      const res = await resend.emails.send({
        from: fromEmail,
        to: [ownerEmail],
        subject: emailContent.subject,
        html: emailContent.html,
        text: emailContent.text,
      });

      if (res.data?.id) {
        emailSent = true;
      } else if (res.error) {
        dispatchError = res.error.message;
        logger.error('[ALERT] Failed to send admin alert email via Resend', res.error);
      }
    } catch (err) {
      dispatchError = err instanceof Error ? err.message : 'Unknown email dispatch error';
      logger.error('[ALERT] Exception sending admin alert email', err);
    }
  }

  // 3. Dispatch WhatsApp (Secondary Channel if configured)
  const ownerWhatsApp = process.env.OWNER_WHATSAPP_PHONE?.trim();
  if (ownerWhatsApp) {
    try {
      const waText = `🚨 *PayTrail Security Alert*\n\n*Event:* ${payload.title}\n*Type:* ${payload.type}\n*Severity:* ${payload.severity}\n*Time:* ${payload.timestamp || new Date().toISOString()}\n${payload.ip ? `*IP:* ${payload.ip}\n` : ''}${payload.reason ? `*Reason:* ${payload.reason}\n` : ''}${summaryCount > 1 ? `\n⚠️ *Aggregated occurrences:* ${summaryCount} in last 15 min\n` : ''}\n_Review admin status card for complete audit history._`;

      const waRes = await sendWhatsAppTextMessage(ownerWhatsApp, waText);
      if (waRes.success) {
        whatsAppSent = true;
      } else {
        logger.warn('[ALERT] WhatsApp alert dispatch failed', { error: waRes.error });
      }
    } catch (err) {
      logger.warn('[ALERT] Exception sending WhatsApp security alert', err);
    }
  }

  return {
    emailSent,
    whatsAppSent,
    summarized: false,
    error: dispatchError,
  };
}
