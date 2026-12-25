import posthog from 'posthog-js';
import { readStoredUtmParams } from '@/lib/utm';

export type FunnelEvent =
  | 'visit'
  | 'signup'
  | 'first_deal'
  | 'first_invoice'
  | 'first_reminder_scheduled'
  | 'paid_plan'
  | 'churn';

export type PwaAnalyticsEvent =
  | 'pwa_install_button_clicked'
  | 'pwa_install_prompt_available'
  | 'pwa_install_accepted'
  | 'pwa_install_dismissed'
  | 'pwa_app_installed';

export interface AnalyticsPayload {
  event: FunnelEvent;
  properties?: Record<string, string | number | boolean | null>;
  consentGranted: boolean;
  timestamp?: string;
}

export interface PwaAnalyticsPayload {
  event: PwaAnalyticsEvent;
  properties?: Record<string, string | number | boolean | null>;
  consentGranted?: boolean;
  timestamp?: string;
}

/**
 * Consent-aware, privacy-respecting product analytics wrapper backed by PostHog.
 * - Drops all events when consentGranted is false.
 * - Never sends sensitive PII (PAN, GSTIN, bank details, emails, phone numbers).
 * - Safe no-op when NEXT_PUBLIC_POSTHOG_KEY is unset or a placeholder.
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

const DEFAULT_POSTHOG_HOST = 'https://us.i.posthog.com';
const CONSENT_STORAGE_KEY = 'paytrail_analytics_consent_v1';

let posthogInitialized = false;

function getPostHogConfig(): { key: string; host: string } | null {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() || '';
  if (!key || key.toLowerCase().includes('placeholder')) {
    return null;
  }
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || DEFAULT_POSTHOG_HOST;
  return { key, host };
}

export type AnalyticsConsentStatus = 'granted' | 'denied' | 'unset';

export function getAnalyticsConsentStatus(): AnalyticsConsentStatus {
  if (typeof window === 'undefined') return 'unset';
  try {
    const val = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'granted') return 'granted';
    if (val === 'denied') return 'denied';
    return 'unset';
  } catch {
    return 'unset';
  }
}

export function isAnalyticsConsentGranted(): boolean {
  return getAnalyticsConsentStatus() === 'granted';
}

export function isPostHogConfigured(): boolean {
  return getPostHogConfig() !== null;
}

export function initPostHog(): boolean {
  if (typeof window === 'undefined') return false;
  if (posthogInitialized) return true;

  const config = getPostHogConfig();
  if (!config) return false;

  try {
    posthog.init(config.key, {
      api_host: config.host,
      opt_out_capturing_by_default: true,
      capture_pageview: false,
      capture_pageleave: false,
      autocapture: false,
      person_profiles: 'identified_only',
      disable_session_recording: true,
      sanitize_properties: (props) => {
        if (!props || typeof props !== 'object') return props;
        const next = { ...props };
        for (const key of Object.keys(next)) {
          if (BLOCKED_PROPERTY_KEYS.has(key.toLowerCase())) {
            delete next[key];
          }
        }
        return next;
      },
    });
    posthogInitialized = true;
    if (isAnalyticsConsentGranted()) {
      posthog.opt_in_capturing();
    }
    return true;
  } catch {
    return false;
  }
}

export function setAnalyticsConsent(granted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, granted ? 'granted' : 'denied');
  } catch {
    // ignore storage errors
  }

  if (!posthogInitialized && granted) {
    initPostHog();
  }
  if (!posthogInitialized) return;

  try {
    if (granted) {
      posthog.opt_in_capturing();
    } else {
      posthog.opt_out_capturing();
      posthog.reset();
    }
  } catch {
    // fail silently
  }
}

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

  if (typeof window !== 'undefined' && getPostHogConfig()) {
    try {
      if (!posthogInitialized) {
        initPostHog();
      }
      const utms = readStoredUtmParams() ?? {};
      posthog.capture(evt.event, {
        ...utms,
        ...evt.properties,
      });
    } catch {
      // Never break user flows due to analytics errors
    }
  }
  return true;
}

export function trackPwaEvent(input: PwaAnalyticsPayload): boolean {
  const consentGranted = input.consentGranted ?? isAnalyticsConsentGranted();
  if (!consentGranted) return false;

  const properties = sanitizeAnalyticsProperties(input.properties);
  if (typeof window !== 'undefined' && getPostHogConfig()) {
    try {
      if (!posthogInitialized) {
        initPostHog();
      }
      const utms = readStoredUtmParams() ?? {};
      posthog.capture(input.event, {
        ...utms,
        ...properties,
      });
    } catch {
      // Never break install flows due to analytics errors
    }
  }
  return true;
}

export function trackPageView(pathname: string, consentGranted = isAnalyticsConsentGranted()): boolean {
  if (!consentGranted) return false;
  if (typeof window === 'undefined' || !getPostHogConfig()) return false;

  try {
    if (!posthogInitialized) {
      initPostHog();
    }
    const utms = readStoredUtmParams() ?? {};
    posthog.capture('$pageview', {
      $current_url: `${window.location.origin}${pathname}`,
      path: pathname,
      ...utms,
    });
    return true;
  } catch {
    return false;
  }
}

export function identifyAnalyticsUser(
  anonymousUserId: string,
  consentGranted: boolean,
  traits?: Record<string, string | number | boolean | null>
): boolean {
  if (!consentGranted || !anonymousUserId) return false;
  if (typeof window === 'undefined' || !getPostHogConfig()) return false;

  try {
    if (!posthogInitialized) {
      initPostHog();
    }
    posthog.identify(anonymousUserId, sanitizeAnalyticsProperties(traits));
    return true;
  } catch {
    return false;
  }
}
