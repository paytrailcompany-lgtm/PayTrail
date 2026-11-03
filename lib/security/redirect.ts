/**
 * Open Redirect Protection and URL Sanitizer
 *
 * Prevents attackers from using PayTrail auth callbacks or login forms
 * as open redirect trampolines to phishing destinations.
 */

const FORBIDDEN_SCHEMES = ['javascript:', 'data:', 'vbscript:', 'file:'];

/**
 * Validates and sanitizes a post-auth redirect target URL.
 * Only allows safe relative paths or matching first-party app domains.
 */
export function sanitizeRedirectUrl(
  target: string | null | undefined,
  fallback: string = '/dashboard'
): string {
  if (!target || typeof target !== 'string') {
    return fallback;
  }

  // 1. Strip whitespace and CRLF injection characters
  const clean = target.trim().replace(/[\r\n]/g, '');

  if (!clean) {
    return fallback;
  }

  const lower = clean.toLowerCase();

  // 2. Block malicious pseudo-protocols
  if (FORBIDDEN_SCHEMES.some((scheme) => lower.startsWith(scheme))) {
    return fallback;
  }

  // 3. Block protocol-relative URLs (e.g. "//evil.com" or "/\\evil.com")
  if (clean.startsWith('//') || clean.startsWith('/\\') || clean.startsWith('\\\\')) {
    return fallback;
  }

  // 4. Safe relative path: starts with single '/'
  if (clean.startsWith('/') && !clean.startsWith('//')) {
    // Ensure no control characters or backslash tricks
    if (clean.includes('\\')) {
      return fallback;
    }
    return clean;
  }

  // 5. Absolute URL validation (must strictly match NEXT_PUBLIC_APP_URL)
  try {
    const parsed = new URL(clean);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;

    if (appUrl) {
      const allowedOrigin = new URL(appUrl).origin;
      if (parsed.origin === allowedOrigin) {
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
    } else {
      // In development fallback, allow localhost origins
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
    }
  } catch {
    // Invalid URL syntax
    return fallback;
  }

  // Untrusted external origin -> fallback
  return fallback;
}

