import 'server-only';

import { createServiceClient } from '@/lib/supabase/service';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import {
  ADMIN_SESSION_MAX_DURATION_MS,
  ADMIN_SESSION_IDLE_TIMEOUT_MS,
  ADMIN_MFA_SENSITIVE_WINDOW_MS,
} from '@/lib/security/admin-session';

export interface AdminSecurityStatusMetrics {
  mfaVerified: boolean;
  aalLevel: string;
  sensitiveMfaActive: boolean;
  sensitiveMfaRemainingSeconds: number;
  sessionAgeMinutes: number;
  sessionMaxHours: number;
  idleRemainingMinutes: number;
  lastLoginIp: string;
  blockedAttempts24h: number;
  whatsappKillSwitchArmed: boolean;
  remindersKillSwitchArmed: boolean;
}

/**
 * Fetches real-time security and operational health indicators for the owner admin dashboard.
 */
export async function getAdminSecurityStatusMetrics(clientIp = 'unknown'): Promise<AdminSecurityStatusMetrics> {
  const { session } = await getVerifiedAdminContext();
  const supabase = createServiceClient();
  const now = Date.now();

  // 1. Session Age & Idle Calculations
  const elapsedMs = Math.max(0, now - session.session_started_at);
  const sessionAgeMinutes = Math.floor(elapsedMs / (60 * 1000));

  const idleElapsedMs = Math.max(0, now - session.last_activity_at);
  const idleRemainingMinutes = Math.max(0, Math.floor((ADMIN_SESSION_IDLE_TIMEOUT_MS - idleElapsedMs) / (60 * 1000)));

  const mfaElapsedMs = Math.max(0, now - session.mfa_verified_at);
  const sensitiveMfaActive = mfaElapsedMs <= ADMIN_MFA_SENSITIVE_WINDOW_MS;
  const sensitiveMfaRemainingSeconds = Math.max(0, Math.floor((ADMIN_MFA_SENSITIVE_WINDOW_MS - mfaElapsedMs) / 1000));

  // 2. Query 24h Blocked Attempts Count
  let blockedAttempts24h = 0;
  try {
    const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await supabase
      .from('admin_blocked_attempts')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', oneDayAgo);

    blockedAttempts24h = count || 0;
  } catch {
    blockedAttempts24h = 0;
  }

  // 3. Query Kill Switches from admin_settings
  let whatsappKillSwitchArmed = false;
  let remindersKillSwitchArmed = false;
  try {
    const { data: settings } = await supabase
      .from('admin_settings')
      .select('whatsapp_kill_switch, reminders_kill_switch')
      .eq('is_singleton', true)
      .single();

    if (settings) {
      whatsappKillSwitchArmed = Boolean(settings.whatsapp_kill_switch);
      remindersKillSwitchArmed = Boolean(settings.reminders_kill_switch);
    }
  } catch {
    // Default safe
  }

  return {
    mfaVerified: true,
    aalLevel: 'AAL2 (TOTP)',
    sensitiveMfaActive,
    sensitiveMfaRemainingSeconds,
    sessionAgeMinutes,
    sessionMaxHours: Math.floor(ADMIN_SESSION_MAX_DURATION_MS / (60 * 60 * 1000)),
    idleRemainingMinutes,
    lastLoginIp: clientIp,
    blockedAttempts24h,
    whatsappKillSwitchArmed,
    remindersKillSwitchArmed,
  };
}
