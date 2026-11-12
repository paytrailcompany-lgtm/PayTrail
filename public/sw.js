/**
 * PayTrail Progressive Web App (PWA) Service Worker
 *
 * CACHE POLICY (Strict Privacy & Financial Isolation):
 * - NEVER caches `/api/*`, `/dashboard/*`, `/deals/*`, `/invoices/*`, `/settings/*`, or external Supabase endpoints.
 * - Private financial, deals, invoices, and token data are ALWAYS fetched fresh over the network.
 * - Only immutable static shell assets (CSS, JS, fonts, app icons, and /offline fallback) are cached.
 */

const CACHE_NAME = 'paytrail-static-v1';

// Static assets to pre-cache on install
const PRECACHE_ASSETS = [
  '/offline',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon.svg',
  '/favicon.ico',
];

// Paths strictly excluded from caching (Privacy & Security)
const EXCLUDED_PATHS = [
  '/api/',
  '/admin',
  '/dashboard',
  '/deals',
  '/invoices',
  '/brands',
  '/settings',
  '/studio',
  '/checkout',
  '/onboarding',
  '/portal',
  '/u/',
  '/auth/',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        return Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        );
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // 1. Never intercept non-GET requests (mutations must always hit server)
  if (request.method !== 'GET') {
    return;
  }

  // 2. Strict Security Boundary: Never cache API, Supabase, or private financial/auth routes
  const isExcluded =
    EXCLUDED_PATHS.some((path) => url.pathname.startsWith(path)) ||
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('google') ||
    url.hostname.includes('turnstile');

  if (isExcluded) {
    // Network-only for all private/financial endpoints. Never hit cache.
    return;
  }

  // 3. Navigation Requests (Page loads): Network-first with offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedFallback = await cache.match('/offline');
        return cachedFallback || Response.error();
      })
    );
    return;
  }

  // 4. Static Assets (_next/static, icons, images, fonts): Stale-While-Revalidate
  const isStaticAsset =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/images/') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.endsWith('.ico');

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const responseToCache = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(request, responseToCache);
              });
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }
});
