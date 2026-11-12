import 'server-only';
import { logger } from '@/lib/logger';

export interface TurnstileVerificationResult {
  success: boolean;
  errorCodes?: string[];
  hostname?: string;
  action?: string;
}

const DUMMY_TEST_KEY_PREFIXES = ['1x000000', '2x000000', '3x000000'];

function isDummyOrPlaceholderKey(value: string | undefined): boolean {
  const clean = value?.trim();
  if (!clean || clean.toLowerCase().includes('placeholder')) {
    return true;
  }
  return DUMMY_TEST_KEY_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

/**
 * Checks whether production Cloudflare Turnstile credentials have been provided.
 * Returns false if keys are missing, placeholders, or dummy test keys.
 */
export function isTurnstileConfigured(): boolean {
  const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim();
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  return Boolean(!isDummyOrPlaceholderKey(secretKey) && !isDummyOrPlaceholderKey(siteKey));
}

/**
 * Verifies a Cloudflare Turnstile captcha token server-side.
 * Adheres to Cloudflare's server-side siteverify specification.
 * Supports test tokens ONLY outside production (NODE_ENV !== 'production').
 * In production, fails closed if keys are missing/dummy or bypass tokens are sent.
 */
export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<TurnstileVerificationResult> {
  const cleanToken = token?.trim();
  const isProduction = process.env.NODE_ENV === 'production';

  if (!cleanToken) {
    return { success: false, errorCodes: ['missing-input-response'] };
  }

  // Test/development bypasses MUST NEVER operate in production builds
  if (cleanToken === 'test_turnstile_pass' || cleanToken.startsWith('XXXX.')) {
    if (!isProduction) {
      return { success: true };
    }
    return { success: false, errorCodes: ['invalid-input-response'] };
  }

  if (process.env.NODE_ENV === 'test') {
    return { success: true };
  }

  const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (isProduction && isDummyOrPlaceholderKey(secretKey)) {
    logger.error('[CRITICAL SECURITY] Turnstile secret key is missing or dummy in production; failing closed.');
    return { success: false, errorCodes: ['missing-input-secret'] };
  }

  // Non-production local development convenience fallback
  const effectiveSecret =
    secretKey && !secretKey.toLowerCase().includes('placeholder')
      ? secretKey
      : '1x0000000000000000000000000000000AA';

  try {
    const formData = new URLSearchParams();
    formData.append('secret', effectiveSecret);
    formData.append('response', cleanToken);
    if (remoteIp && remoteIp !== '127.0.0.1' && remoteIp !== 'unknown') {
      formData.append('remoteip', remoteIp);
    }

    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
      },
    });

    if (!response.ok) {
      logger.error('Turnstile verification endpoint returned HTTP error', {
        status: response.status,
      });
      return { success: false, errorCodes: ['http-error'] };
    }

    const outcome = (await response.json()) as {
      success: boolean;
      'error-codes'?: string[];
      hostname?: string;
      action?: string;
    };

    return {
      success: outcome.success,
      errorCodes: outcome['error-codes'],
      hostname: outcome.hostname,
      action: outcome.action,
    };
  } catch (err) {
    logger.error('Failed to verify Turnstile token', { err });
    return { success: false, errorCodes: ['internal-error'] };
  }
}
