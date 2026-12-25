/**
 * Dynamic Nonce-Based Content Security Policy (CSP) Helpers
 *
 * Uses per-request cryptographic nonces so Next.js 16 App Router dynamically rendered
 * pages execute framework scripts, hydration payloads, and ThemeProvider scripts without
 * 'unsafe-inline' or 'unsafe-eval' in script-src (in production).
 *
 * Note on style-src:
 * 'unsafe-inline' remains on style-src and is documented here because React SSR progress bars
 * (style={{ width }}), @base-ui/react floating positioning, Razorpay Checkout modal DOM,
 * and Cloudflare Turnstile inject inline style="" HTML attributes, which cannot use nonces.
 */

export interface CspBuildOptions {
  nonce: string;
  isDev: boolean;
  upgradeInsecureRequests: boolean;
}

export function generateCspNonce(): string {
  const uuid = globalThis.crypto.randomUUID();
  if (typeof btoa === 'function') {
    return btoa(uuid);
  }
  return Buffer.from(uuid).toString('base64');
}

export function buildCspHeader({
  nonce,
  isDev,
  upgradeInsecureRequests,
}: CspBuildOptions): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://checkout.razorpay.com https://challenges.cloudflare.com https://accounts.google.com/gsi/client https://*.i.posthog.com https://*.posthog.com${isDev ? " 'unsafe-eval'" : ''}`,
    // Inline style="" attributes are injected by React progress bars, Base UI portals, Razorpay, and Turnstile
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://*.supabase.co https://*.razorpay.com https:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://challenges.cloudflare.com https://accounts.google.com",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.razorpay.com https://lumberjack.razorpay.com https://challenges.cloudflare.com https://accounts.google.com https://*.upstash.io https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io https://*.i.posthog.com https://*.posthog.com",
    "worker-src 'self' blob:",
  ];

  if (upgradeInsecureRequests) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}
