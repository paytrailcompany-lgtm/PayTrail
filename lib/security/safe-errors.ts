import 'server-only';
import crypto from 'node:crypto';
import { logger } from '@/lib/logger';
import * as Sentry from '@sentry/nextjs';

export interface SafeActionErrorResult {
  success: false;
  error: string;
  refId: string;
}

/**
 * Generate a short, collision-resistant opaque incident reference ID.
 * Example: "ref_8f2a1b9c3d4e"
 */
export function generateIncidentRef(): string {
  return `ref_${crypto.randomBytes(6).toString('hex')}`;
}

/**
 * Creates a safe, sanitized error response for Server Actions and API endpoints.
 *
 * 1. Logs the full error name, message, stack trace, and context safely on the server
 *    using logger.error (which automatically redacts PAN, bank details, credentials, and PII).
 * 2. Tags and reports the exception in Sentry with the generated incident reference ID.
 * 3. Returns ONLY a simple, friendly message with the reference ID to the client browser.
 *    Never exposes database schema, constraint names, SQL queries, or file paths.
 */
export function createSafeActionError(
  actionName: string,
  rawError: unknown,
  userMessage = 'An unexpected error occurred. Please try again.',
  context?: Record<string, unknown>
): SafeActionErrorResult {
  const refId = generateIncidentRef();

  // Log full internal details and stack trace on server
  logger.error(`[${actionName}] Failure (${refId})`, rawError, {
    refId,
    action: actionName,
    ...context,
  });

  // Track exception in Sentry with incident reference tag
  try {
    if (rawError instanceof Error) {
      Sentry.captureException(rawError, {
        tags: {
          refId,
          actionName,
        },
        extra: context,
      });
    } else if (typeof rawError === 'string') {
      Sentry.captureMessage(`[${actionName}] ${rawError}`, {
        level: 'error',
        tags: {
          refId,
          actionName,
        },
        extra: context,
      });
    }
  } catch {
    // Sentry capture failure should never throw to user
  }

  // Format clean user-facing message with reference code for customer support
  const cleanMessage = `${userMessage} (Reference: ${refId})`;

  return {
    success: false,
    error: cleanMessage,
    refId,
  };
}
