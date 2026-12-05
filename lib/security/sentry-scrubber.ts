/**
 * Fintech-Grade Sentry Scrubber Utility
 *
 * Ensures NO PII, financial credentials (PAN, GSTIN, Bank Accounts, IFSC, UPI, cards),
 * passwords, bearer tokens, payment/webhook signatures, cookies, or secrets ever
 * escape into Sentry error telemetry, spans, or breadcrumbs.
 */

import { redactSensitiveData } from '@/lib/logger';
import type { Breadcrumb, ErrorEvent, EventHint, init } from '@sentry/nextjs';

function safeHashIpForTelemetry(ip: string): string {
  if (typeof window !== 'undefined' || typeof process === 'undefined') {
    return '[REDACTED_IP]';
  }
  const getBuiltin = (process as unknown as { getBuiltinModule?: (id: string) => typeof import('node:crypto') | undefined }).getBuiltinModule;
  const nodeCrypto = typeof getBuiltin === 'function' ? getBuiltin('node:crypto') : undefined;
  if (!nodeCrypto) {
    return '[REDACTED_IP]';
  }
  const cleanIp = ip.split(',')[0].trim();
  if (!cleanIp || cleanIp === 'unknown') return 'ip_unknown';
  const salt =
    process.env['DPDP_IP_SALT']?.trim() ||
    process.env['ADMIN_SECRET']?.trim() ||
    process.env['ENCRYPTION_KEY']?.trim() ||
    'paytrail_dpdp_privacy_ip_salt_2026_secured';
  return nodeCrypto.createHmac('sha256', salt).update(`dpdp_audit:${cleanIp}`).digest('hex');
}

export type SentryStreamedSpan = Parameters<
  NonNullable<Parameters<typeof init>[0]['beforeSendSpan']>
>[0];

export const SENTRY_IGNORED_ERRORS: Array<string | RegExp> = [
  'NEXT_REDIRECT',
  'NEXT_NOT_FOUND',
  /ResizeObserver loop/i,
  'AbortError',
];

export const SENTRY_SAFE_DATA_COLLECTION: NonNullable<
  Parameters<typeof init>[0]['dataCollection']
> = {
  userInfo: false,
  cookies: false,
  httpBodies: [],
  urlQueryParams: false,
  httpHeaders: {
    request: {
      deny: [
        'cookie',
        'set-cookie',
        'authorization',
        'x-razorpay-signature',
        'x-hub-signature-256',
        'x-goog-api-key',
        'x-api-key',
      ],
    },
    response: false,
  },
};

const SENSITIVE_HEADER_FRAGMENTS = [
  'cookie',
  'authorization',
  'auth',
  'token',
  'secret',
  'signature',
  'api-key',
  'apikey',
  'x-goog-api-key',
  'cron',
  'forwarded',
  'real-ip',
  'client-ip',
  'remote-addr',
  'connecting-ip',
];

const SENSITIVE_QUERY_KEYS = new Set([
  'key',
  'apikey',
  'api_key',
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'code',
  'secret',
  'signature',
  'sig',
  'password',
  'passcode',
  'otp',
  'auth',
  'pan',
  'gstin',
  'phone',
  'upi',
  'upi_id',
  'email',
  'contact',
  'contact_email',
  'contact_phone',
  'brand_email',
  'recipient',
  'beneficiary',
]);

const IGNORED_CONTROL_FLOW_MESSAGES = ['NEXT_REDIRECT', 'NEXT_NOT_FOUND'];

function scrubUrlOrQueryString(raw: string): string {
  try {
    const isAbsolute = /^https?:\/\//i.test(raw);
    const parsed = new URL(raw, isAbsolute ? undefined : 'https://placeholder.local');
    for (const [param] of Array.from(parsed.searchParams.entries())) {
      const lower = param.toLowerCase();
      if (
        SENSITIVE_QUERY_KEYS.has(lower) ||
        lower.includes('token') ||
        lower.includes('secret') ||
        lower.includes('password') ||
        lower.includes('signature') ||
        lower.includes('key')
      ) {
        parsed.searchParams.set(param, '[REDACTED]');
      }
    }
    const clean = isAbsolute ? parsed.toString() : `${parsed.pathname}${parsed.search}${parsed.hash}`;
    return redactSensitiveData(clean) as string;
  } catch {
    return redactSensitiveData(raw) as string;
  }
}

function scrubRequestFields(request: NonNullable<ErrorEvent['request']>) {
  if (typeof request.url === 'string') {
    request.url = scrubUrlOrQueryString(request.url);
  }

  if (typeof request.query_string === 'string') {
    request.query_string = scrubUrlOrQueryString(`/?${request.query_string.replace(/^\?/, '')}`).replace(/^\/\?/, '');
  } else if (request.query_string && typeof request.query_string === 'object') {
    request.query_string = redactSensitiveData(request.query_string) as typeof request.query_string;
  }

  if (request.headers) {
    const scrubbedHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(request.headers)) {
      const lower = key.toLowerCase();
      if (SENSITIVE_HEADER_FRAGMENTS.some((frag) => lower.includes(frag))) {
        scrubbedHeaders[key] = '[REDACTED_HEADER]';
      } else {
        scrubbedHeaders[key] = redactSensitiveData(value) as string;
      }
    }
    request.headers = scrubbedHeaders;
  }

  if (request.cookies) {
    request.cookies = { session: '[REDACTED_COOKIE]' };
  }

  if (request.data) {
    request.data = redactSensitiveData(request.data);
  }
}

function isNextControlFlowEvent(event: ErrorEvent): boolean {
  const msg = event.message || '';
  if (IGNORED_CONTROL_FLOW_MESSAGES.some((marker) => msg.includes(marker))) {
    return true;
  }
  const values = event.exception?.values || [];
  return values.some((ex) => {
    const val = `${ex.type || ''} ${ex.value || ''}`;
    return IGNORED_CONTROL_FLOW_MESSAGES.some((marker) => val.includes(marker));
  });
}

/**
 * Filter and sanitize Sentry error events before dispatching
 */
export function scrubSentryEvent(event: ErrorEvent, _hint?: EventHint): ErrorEvent | null {
  try {
    if (isNextControlFlowEvent(event)) {
      return null;
    }

    // 1. Scrub User Information (preserve anonymous user ID only, drop IP / Email / Username)
    if (event.user) {
      event.user = event.user.id ? { id: event.user.id } : undefined;
    }

    // 2. Scrub Request URL, Query Params, Headers, Cookies, and Body
    if (event.request) {
      scrubRequestFields(event.request);
    }

    // 3. Scrub Error Message & Exception Details
    if (event.message) {
      event.message = redactSensitiveData(event.message) as string;
    }

    if (event.exception?.values) {
      for (const exception of event.exception.values) {
        if (exception.value) {
          exception.value = redactSensitiveData(exception.value) as string;
        }
      }
    }

    // 4. Scrub Breadcrumbs
    if (event.breadcrumbs) {
      event.breadcrumbs = event.breadcrumbs
        .map((b) => scrubSentryBreadcrumb(b))
        .filter((b): b is Breadcrumb => b !== null);
    }

    // 5. Scrub Tags, Contexts, and Extra Metadata
    if (event.tags) {
      event.tags = redactSensitiveData(event.tags) as Record<string, string>;
    }
    if (event.contexts) {
      event.contexts = redactSensitiveData(event.contexts) as typeof event.contexts;
    }
    if (event.extra) {
      const extraObj = { ...event.extra };
      for (const [key, val] of Object.entries(extraObj)) {
        const lowerKey = key.toLowerCase();
        if ((lowerKey === 'ip' || lowerKey === 'ip_address' || lowerKey === 'client_ip') && typeof val === 'string') {
          extraObj[`${lowerKey}_hash`] = safeHashIpForTelemetry(val);
          delete extraObj[key];
        }
      }
      event.extra = redactSensitiveData(extraObj) as Record<string, unknown>;
    }

    return event;
  } catch {
    // If scrubbing fails, drop the event completely to fail safe
    return null;
  }
}

/**
 * Sanitize Sentry breadcrumbs (scrubs HTTP URLs, form inputs, and financial strings)
 */
export function scrubSentryBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  try {
    const cloned: Breadcrumb = { ...breadcrumb };
    if (cloned.message) {
      cloned.message = redactSensitiveData(cloned.message) as string;
    }
    if (cloned.data) {
      const scrubbed = redactSensitiveData(cloned.data) as Record<string, unknown>;
      for (const urlField of ['url', 'from', 'to']) {
        if (typeof scrubbed[urlField] === 'string') {
          scrubbed[urlField] = scrubUrlOrQueryString(scrubbed[urlField]);
        }
      }
      cloned.data = scrubbed;
    }
    return cloned;
  } catch {
    return null;
  }
}

/**
 * Sanitize Sentry streamed performance spans before dispatch
 */
export function scrubSentrySpan(span: SentryStreamedSpan): SentryStreamedSpan {
  const scrubbedAttributes = redactSensitiveData(span.attributes || {}) as SentryStreamedSpan['attributes'];
  for (const attrKey of ['url.full', 'http.url', 'url.query']) {
    const val = scrubbedAttributes[attrKey];
    if (typeof val === 'string') {
      scrubbedAttributes[attrKey] = scrubUrlOrQueryString(val);
    }
  }

  return {
    ...span,
    name: typeof span.name === 'string' ? scrubUrlOrQueryString(span.name) : span.name,
    attributes: scrubbedAttributes,
  };
}
