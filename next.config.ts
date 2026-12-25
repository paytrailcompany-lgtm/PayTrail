import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

// NOTE: Dynamic per-request nonce Content-Security-Policy is injected by proxy.ts
// via lib/supabase/middleware.ts so script-src requires zero 'unsafe-inline' in production.
const securityHeaders = [
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'on',
  },
  {
    key: 'Cross-Origin-Opener-Policy',
    value: 'same-origin',
  },
  {
    key: 'Cross-Origin-Resource-Policy',
    value: 'same-origin',
  },
];

const noStoreHeaders = [
  {
    key: 'Cache-Control',
    value: 'private, no-store, no-cache, must-revalidate, max-age=0',
  },
  {
    key: 'Pragma',
    value: 'no-cache',
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        // Baseline security headers for all routes
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        // Razorpay Checkout may open bank/3DS popups requiring opener preservation
        source: '/checkout/:path*',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
          ...noStoreHeaders,
        ],
      },
      {
        source: '/checkout',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
          ...noStoreHeaders,
        ],
      },
      // Android Trusted Web Activity (TWA) Digital Asset Links
      {
        source: '/.well-known/assetlinks.json',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/json; charset=utf-8',
          },
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600',
          },
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      // Service worker must always revalidate so app updates propagate reliably
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      // Allow social/link preview scrapers and PWABuilder to fetch manifest, icons, screenshots & OG images
      {
        source: '/manifest.webmanifest',
        headers: [
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      {
        source: '/icons/:path*',
        headers: [
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      {
        source: '/screenshots/:path*',
        headers: [
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      {
        source: '/opengraph-image',
        headers: [
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      {
        source: '/twitter-image',
        headers: [
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      {
        source: '/u/:handle/opengraph-image',
        headers: [
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      {
        source: '/icon.png',
        headers: [
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      {
        source: '/apple-icon.png',
        headers: [
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      {
        source: '/images/:path*',
        headers: [
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
        ],
      },
      // Prevent shared-proxy or browser HTTP caching on sensitive/tokenized routes
      {
        source: '/admin/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/admin',
        headers: noStoreHeaders,
      },
      {
        source: '/api/admin/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/portal/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/settings/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/settings',
        headers: noStoreHeaders,
      },
      {
        source: '/invoices/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/invoices',
        headers: noStoreHeaders,
      },
      {
        source: '/dashboard/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/dashboard',
        headers: noStoreHeaders,
      },
      {
        source: '/deals/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/deals',
        headers: noStoreHeaders,
      },
      {
        source: '/brands/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/brands',
        headers: noStoreHeaders,
      },
      {
        source: '/studio/:path*',
        headers: noStoreHeaders,
      },
      {
        source: '/studio',
        headers: noStoreHeaders,
      },
      {
        source: '/onboarding',
        headers: noStoreHeaders,
      },
    ];
  },
};

const hasSentryUploadCredentials = Boolean(
  process.env.SENTRY_AUTH_TOKEN &&
    process.env.SENTRY_ORG &&
    process.env.SENTRY_PROJECT
);

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  // Exclude internal/stealth routes from the client route manifest bundle
  routeManifestInjection: {
    exclude: ['/admin', /^\/admin\//, '/design-system', /^\/api\/admin\//],
  },
  // Upload private sourcemaps only when CI/Vercel Sentry upload credentials are set,
  // and always remove generated .map files afterward so source code is never publicly served.
  sourcemaps: {
    disable: !hasSentryUploadCredentials,
    deleteSourcemapsAfterUpload: true,
    filesToDeleteAfterUpload: ['.next/static/**/*.map', '.next/server/**/*.map'],
  },
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
  },
});
