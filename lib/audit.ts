import 'server-only';
import { headers } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/service';
import { redactSensitiveData, logger } from '@/lib/logger';
import { hashIpForAudit } from '@/lib/dpdp/hashing';
import type { Json } from '@/lib/types/database';

export type AuditAction =
  | 'reveal_pan'
  | 'reveal_bank_details'
  | 'update_profile'
  | 'update_tax_and_bank'
  | 'update_reminder_rules'
  | 'create_deal'
  | 'update_deal'
  | 'create_invoice'
  | 'update_invoice_status'
  | 'delete_invoice'
  | 'record_payment'
  | 'export_account_data'
  | 'delete_account'
  | 'login'
  | 'logout'
  | 'password_updated'
  | 'security_alert'
  | 'admin_login'
  | 'admin_login_failed'
  | 'admin_mfa_verify'
  | 'admin_reveal_sensitive'
  | 'admin_view_as'
  | 'admin_plan_override'
  | 'admin_kill_switch'
  | 'admin_freeze_user'
  | 'admin_update_settings'
  | 'admin_unpublish_profile'
  | 'admin_breach_incident'
  | 'whatsapp_connection_created'
  | 'whatsapp_connection_tested'
  | 'whatsapp_connection_replaced'
  | 'whatsapp_connection_disconnected'
  | 'whatsapp_connection_revoked'
  | 'whatsapp_connection_error';

const PROHIBITED_AUDIT_KEYS = [
  'pan',
  'bank',
  'bank_details',
  'account_number',
  'accountnumber',
  'ifsc',
  'upi',
  'upi_id',
  'phone',
  'mobile',
  'phone_number',
  'token',
  'access_token',
  'refresh_token',
  'app_secret',
  'appsecret',
  'verify_token',
  'webhook_verify_token',
  'encrypted_access_token',
  'encrypted_app_secret',
  'password',
  'message_text',
  'message_body',
  'message_content',
  'content',
  'ip',
  'ip_address',
  'client_ip',
  'remote_ip',
  'ipaddress',
];

/**
 * Strict compliance sanitizer for audit log entries.
 * Explicitly removes all PAN, bank details, UPI, phone, tokens, and raw message contents.
 */
export function sanitizeAuditMetadata(input: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(input)) {
    const lowerKey = key.toLowerCase();
    const isProhibited = PROHIBITED_AUDIT_KEYS.some((k) => lowerKey === k || lowerKey.endsWith(`_${k}`) || lowerKey.includes(k));

    if (isProhibited) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
      sanitized[key] = sanitizeAuditMetadata(val as Record<string, unknown>);
    } else if (Array.isArray(val)) {
      sanitized[key] = val.map((item) =>
        typeof item === 'object' && item !== null ? sanitizeAuditMetadata(item as Record<string, unknown>) : redactSensitiveData(item)
      );
    } else {
      sanitized[key] = redactSensitiveData(val);
    }
  }

  return sanitized;
}

export interface AuditLogParams {
  userId: string;
  action: AuditAction;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Records an immutable compliance and security audit entry.
 * Automatically scrubs sensitive credentials from metadata and
 * captures caller IP address and user-agent.
 */
export async function logAuditEvent({
  userId,
  action,
  entityType,
  entityId,
  metadata = {},
}: AuditLogParams): Promise<void> {
  try {
    const headerList = await headers();
    const forwardedFor = headerList.get('x-forwarded-for');
    const ipAddress = forwardedFor ? forwardedFor.split(',')[0].trim() : headerList.get('x-real-ip') || 'unknown';
    const userAgent = headerList.get('user-agent') || 'unknown';

    // Ensure all metadata is safe from PII/financial/message leakage
    const sanitizedMetadata = sanitizeAuditMetadata(metadata) as Json;

    const supabase = createServiceClient();

    const { error } = await supabase.from('audit_log').insert({
      user_id: userId,
      action,
      entity_type: entityType || null,
      entity_id: entityId || null,
      ip_address: hashIpForAudit(ipAddress),
      user_agent: userAgent,
      metadata: sanitizedMetadata,
    });

    if (error) {
      logger.error('Failed to write audit log entry', error, { action, userId });
    }
  } catch (err) {
    // Audit logging failure should be logged but not crash customer-facing transaction
    logger.error('Exception during audit log dispatch', err, { action, userId });
  }
}

