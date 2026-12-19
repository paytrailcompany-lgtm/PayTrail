/**
 * Feature-flagged Agency plan placeholder and WhatsApp quota usage helpers.
 * All active plan limits remain centralized in lib/plans.ts.
 */
export const AGENCY_PLAN_ENABLED = false;

export const AGENCY_PLAN_PLACEHOLDER = {
  id: 'agency',
  name: 'Agency',
  enabled: AGENCY_PLAN_ENABLED,
  description: 'Multi-creator workspaces, shared finance inbox, and team roles (planned).',
} as const;

export interface WhatsAppQuotaStatus {
  used: number;
  limit: number;
  percentUsed: number;
  remaining: number;
  shouldShowUpgradeNudge: boolean;
  isExhausted: boolean;
}

/**
 * Computes WhatsApp monthly quota utilization and flags an upgrade nudge at >= 80%.
 */
export function getWhatsAppQuotaStatus(used: number, limit: number): WhatsAppQuotaStatus {
  const safeUsed = Math.max(0, Math.floor(used || 0));
  const safeLimit = Math.max(0, Math.floor(limit || 0));

  if (safeLimit === 0) {
    return {
      used: safeUsed,
      limit: 0,
      percentUsed: safeUsed > 0 ? 100 : 0,
      remaining: 0,
      shouldShowUpgradeNudge: true,
      isExhausted: true,
    };
  }

  const percentUsed = Math.min(100, Math.round((safeUsed / safeLimit) * 100));
  const remaining = Math.max(0, safeLimit - safeUsed);

  return {
    used: safeUsed,
    limit: safeLimit,
    percentUsed,
    remaining,
    shouldShowUpgradeNudge: percentUsed >= 80,
    isExhausted: remaining === 0,
  };
}
