/**
 * Strict First-Party CORS & Origin Validation Helpers
 *
 * Prevents wildcard '*' origins, blind Origin reflection, and cross-origin JSON POSTs
 * to sensitive public or authenticated API endpoints.
 */

export function getEffectiveRequestOrigin(request: {
  nextUrl: { origin: string; protocol: string };
  headers: { get(name: string): string | null };
}): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim();
  const host = forwardedHost || request.headers.get('host')?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const rawProto = forwardedProto || request.nextUrl.protocol.replace(/:$/, '') || 'https';
  const proto = rawProto === 'http' || rawProto === 'https' ? rawProto : 'https';

  if (host) {
    try {
      return new URL(`${proto}://${host}`).origin;
    } catch {
      // Fallback to Next URL origin
    }
  }

  return request.nextUrl.origin;
}

export function getAllowedOrigins(requestOrigin?: string): Set<string> {
  const allowed = new Set<string>();

  if (requestOrigin) {
    try {
      allowed.add(new URL(requestOrigin).origin);
    } catch {
      // Ignore malformed request origin
    }
  }

  // Prefer runtime server APP_URL when set alongside NEXT_PUBLIC_APP_URL
  const runtimeAppUrl = process.env['APP_URL']?.trim();
  const publicAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();

  for (const rawUrl of [runtimeAppUrl, publicAppUrl]) {
    if (!rawUrl) continue;
    try {
      allowed.add(new URL(rawUrl).origin);
    } catch {
      // Ignore invalid env URL
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    allowed.add('http://localhost:3000');
    allowed.add('http://127.0.0.1:3000');
  }

  return allowed;
}

/**
 * Validates that a browser-supplied Origin header matches an explicitly allowed origin.
 * Returns the verified origin string, or null if absent/disallowed.
 */
export function resolveAllowedCorsOrigin(
  requestOriginHeader: string | null,
  currentRequestOrigin?: string
): string | null {
  if (!requestOriginHeader) {
    return null;
  }

  try {
    const parsedOrigin = new URL(requestOriginHeader).origin;
    const allowedOrigins = getAllowedOrigins(currentRequestOrigin);
    return allowedOrigins.has(parsedOrigin) ? parsedOrigin : null;
  } catch {
    return null;
  }
}

/**
 * Builds strict CORS response headers ONLY when the request Origin is verified first-party.
 * Never sets Access-Control-Allow-Origin: * or reflects untrusted origins.
 */
export function buildStrictCorsHeaders(
  requestOriginHeader: string | null,
  currentRequestOrigin?: string,
  allowedMethods = 'POST, OPTIONS'
): Record<string, string> {
  const verifiedOrigin = resolveAllowedCorsOrigin(requestOriginHeader, currentRequestOrigin);
  if (!verifiedOrigin) {
    return {
      Vary: 'Origin',
    };
  }

  return {
    'Access-Control-Allow-Origin': verifiedOrigin,
    'Access-Control-Allow-Methods': allowedMethods,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '300',
    Vary: 'Origin',
  };
}
