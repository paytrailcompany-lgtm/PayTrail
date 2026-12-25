export const UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
] as const;

export type UtmKey = (typeof UTM_KEYS)[number];

export interface UtmAttribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  landing_path?: string;
  referrer_host?: string;
}

const STORAGE_KEY = 'paytrail_utm_attribution_v1';
const MAX_VALUE_LENGTH = 120;

function sanitizeUtmValue(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/[\r\n\t]/g, ' ').slice(0, MAX_VALUE_LENGTH);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function extractUtmParams(search: string): Partial<Record<UtmKey, string>> {
  const result: Partial<Record<UtmKey, string>> = {};
  if (!search) return result;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  for (const key of UTM_KEYS) {
    const val = sanitizeUtmValue(params.get(key));
    if (val) {
      result[key] = val;
    }
  }
  return result;
}

export function extractReferrerHost(referrer: string): string | undefined {
  if (!referrer) return undefined;
  try {
    const parsed = new URL(referrer);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
    return parsed.hostname.toLowerCase().slice(0, MAX_VALUE_LENGTH);
  } catch {
    return undefined;
  }
}

/**
 * Persists first-touch UTM parameters and referrer host in sessionStorage
 * (no cross-site cookies, no PII, cleared automatically when the tab closes).
 * Call only when running in the browser.
 */
export function captureUtmFromCurrentUrl(
  search?: string,
  pathname?: string,
  referrer?: string
): UtmAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawSearch = search ?? window.location.search;
    const rawPath = pathname ?? window.location.pathname;
    const rawReferrer = referrer ?? document.referrer;

    const extracted = extractUtmParams(rawSearch);
    const hasNewUtms = Object.keys(extracted).length > 0;
    const existing = readStoredUtmParams();

    // Preserve first-touch attribution if already stored and no explicit new UTM arrived
    if (existing && !hasNewUtms) {
      return existing;
    }

    const referrerHost = extractReferrerHost(rawReferrer);
    const merged: UtmAttribution = {
      ...(existing ?? {}),
      ...extracted,
      landing_path: existing?.landing_path || rawPath.slice(0, MAX_VALUE_LENGTH),
      ...(referrerHost && !existing?.referrer_host ? { referrer_host: referrerHost } : {}),
    };

    if (Object.keys(merged).length === 0) return null;
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return null;
  }
}

export function readStoredUtmParams(): UtmAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const record = parsed as Record<string, unknown>;
    const clean: UtmAttribution = {};
    for (const key of [...UTM_KEYS, 'landing_path', 'referrer_host'] as const) {
      const val = record[key];
      if (typeof val === 'string' && val.trim().length > 0) {
        clean[key] = val.trim().slice(0, MAX_VALUE_LENGTH);
      }
    }
    return Object.keys(clean).length > 0 ? clean : null;
  } catch {
    return null;
  }
}
