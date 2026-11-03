import 'server-only';
import { headers } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/service';
import { redactSensitiveData, logger } from '@/lib/logger';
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
  | 'security_alert';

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

    // Ensure all metadata is safe from PII/credential leakage
    const sanitizedMetadata = redactSensitiveData(metadata) as Json;

    const supabase = createServiceClient();

    const { error } = await supabase.from('audit_log').insert({
      user_id: userId,
      action,
      entity_type: entityType || null,
      entity_id: entityId || null,
      ip_address: ipAddress,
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

