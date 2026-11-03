/**
 * Fintech-Grade Sentry Scrubber Utility
 *
 * Ensures NO PII, financial credentials (PAN, GSTIN, Bank Accounts, IFSC),
 * bearer tokens, cookies, or secrets ever escape into Sentry error telemetry.
 */

import { redactSensitiveData } from '@/lib/logger';
import type { ErrorEvent, EventHint } from '@sentry/nextjs';

/**
 * Filter and sanitize Sentry events before dispatching
 */
export function scrubSentryEvent(event: ErrorEvent, _hint?: EventHint): ErrorEvent | null {
  try {
    // 1. Scrub User Information (preserve anonymous user ID only, drop IP / Email)
    if (event.user) {
      event.user = {
        id: event.user.id,
      };
    }

    // 2. Scrub Request Headers and Body
    if (event.request) {
      if (event.request.headers) {
        const scrubbedHeaders: Record<string, string> = {};
        for (const [key, value] of Object.entries(event.request.headers)) {
          const lower = key.toLowerCase();
          if (
            lower.includes('cookie') ||
            lower.includes('authorization') ||
            lower.includes('auth') ||
            lower.includes('token') ||
            lower.includes('secret')
          ) {
            scrubbedHeaders[key] = '[REDACTED_HEADER]';
          } else {
            scrubbedHeaders[key] = value;
          }
        }
        event.request.headers = scrubbedHeaders;
      }

      if (event.request.cookies) {
        event.request.cookies = { session: '[REDACTED_COOKIE]' };
      }

      if (event.request.data) {
        event.request.data = redactSensitiveData(event.request.data);
      }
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
      for (const breadcrumb of event.breadcrumbs) {
        if (breadcrumb.message) {
          breadcrumb.message = redactSensitiveData(breadcrumb.message) as string;
        }
        if (breadcrumb.data) {
          breadcrumb.data = redactSensitiveData(breadcrumb.data) as Record<string, unknown>;
        }
      }
    }

    // 5. Scrub Extra Metadata
    if (event.extra) {
      event.extra = redactSensitiveData(event.extra) as Record<string, unknown>;
    }

    return event;
  } catch {
    // If scrubbing fails, drop the event completely to fail safe
    return null;
  }
}
