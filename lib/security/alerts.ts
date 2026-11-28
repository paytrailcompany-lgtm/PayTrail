import 'server-only';
import * as Sentry from '@sentry/nextjs';
import { logger, redactSensitiveData } from '@/lib/logger';
import { createServiceClient } from '@/lib/supabase/service';
import { hashIpForAudit } from '@/lib/dpdp/hashing';
import type { Json } from '@/lib/types/database';

export type SecurityAlertType =
  | 'FAILED_LOGIN_SPIKE'
  | 'WEBHOOK_SIGNATURE_FAILURE'
  | 'RATE_LIMIT_SPIKE'
  | 'PAYMENT_FAILURE'
  | 'JOB_FAILURE';

export interface SecurityAlertPayload {
  type: SecurityAlertType;
  severity: 'MEDIUM' | 'HIGH' | 'CRITICAL';
  source: string;
  details: Record<string, unknown>;
  userId?: string;
  ip?: string;
}

/**
 * Fintech Security Alert Dispatcher
 * Dispatches structured alerts across Sentry error telemetry, server audit logs,
 * and high-priority monitoring sinks.
 */
export async function sendSecurityAlert(payload: SecurityAlertPayload): Promise<void> {
  const safeDetails = redactSensitiveData(payload.details) as Json;

  // 1. Log structured alert with explicit security tag for log monitoring systems (Datadog/CloudWatch)
  const logPrefix = `[SECURITY_ALERT][${payload.severity}][${payload.type}]`;
  logger.error(`${logPrefix} detected from source "${payload.source}"`, null, {
    type: payload.type,
    severity: payload.severity,
    source: payload.source,
    userId: payload.userId,
    ip: payload.ip,
    details: safeDetails,
    timestamp: new Date().toISOString(),
  });

  // 2. Dispatch Sentry event with indexed alert tags for real-time Slack/PagerDuty triggers
  try {
    Sentry.captureMessage(`${logPrefix} ${payload.source}`, {
      level: payload.severity === 'CRITICAL' ? 'fatal' : 'error',
      tags: {
        security_alert: 'true',
        alert_type: payload.type,
        severity: payload.severity,
        source: payload.source,
      },
      extra: {
        ...(typeof safeDetails === 'object' && safeDetails !== null && !Array.isArray(safeDetails) ? safeDetails : { details: safeDetails }),
        ip_hash: payload.ip ? hashIpForAudit(payload.ip) : undefined,
      },
      user: payload.userId ? { id: payload.userId } : undefined,
    });
  } catch {
    // Sentry unconfigured or network failure: non-blocking
  }

  // 3. Persist high-severity incidents to immutable audit_log if database is reachable
  try {
    if (payload.severity === 'HIGH' || payload.severity === 'CRITICAL') {
      const supabase = createServiceClient();
      await supabase.from('audit_log').insert({
        user_id: payload.userId || '00000000-0000-0000-0000-000000000000', // system sentinel UUID if anonymous
        action: 'security_alert',
        entity_type: payload.type,
        entity_id: payload.source,
        ip_address: payload.ip ? hashIpForAudit(payload.ip) : 'ip_unknown',
        metadata: {
          severity: payload.severity,
          source: payload.source,
          ip_hash: payload.ip ? hashIpForAudit(payload.ip) : null,
          details: safeDetails,
        } as unknown as Json,
      });
    }
  } catch {
    // Non-blocking fallback
  }
}

