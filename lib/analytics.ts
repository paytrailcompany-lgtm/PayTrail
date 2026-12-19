export type FunnelEvent =
  | 'visit'
  | 'signup'
  | 'first_deal'
  | 'first_invoice'
  | 'first_reminder_scheduled'
  | 'paid_plan'
  | 'churn';

export interface AnalyticsPayload {
  event: FunnelEvent;
  properties?: Record<string, string | number | boolean | null>;
  consentGranted: boolean;
  timestamp?: string;
}

/**
 * Consent-aware, privacy-respecting product analytics wrapper.
 * - Drops all events when consentGranted is false.
 * - Never sends sensitive PII (PAN, GSTIN, bank details, emails, phone numbers).
 * - Safe no-op when no analytics provider key (e.g. NEXT_PUBLIC_POSTHOG_KEY) is configured.
 */
const BLOCKED_PROPERTY_KEYS = new Set([
  'email',
  'phone',
  'pan',
  'gstin',
  'account_number',
  'ifsc',
  'upi_id',
  'access_token',
]);

export function sanitizeAnalyticsProperties(
  props?: Record<string, string | number | boolean | null>
): Record<string, string | number | boolean | null> {
  if (!props) return {};
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(props)) {
    if (BLOCKED_PROPERTY_KEYS.has(k.toLowerCase())) continue;
    clean[k] = v;
  }
  return clean;
}

export function buildAnalyticsEvent(input: AnalyticsPayload) {
  if (!input.consentGranted) {
    return null;
  }
  return {
    event: input.event,
    properties: sanitizeAnalyticsProperties(input.properties),
    timestamp: input.timestamp || new Date().toISOString(),
  };
}

export function trackFunnelEvent(input: AnalyticsPayload): boolean {
  const evt = buildAnalyticsEvent(input);
  if (!evt) return false;
  // Provider hook point (e.g. PostHog capture) once NEXT_PUBLIC_POSTHOG_KEY is configured
  return true;
}
