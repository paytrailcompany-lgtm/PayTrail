/**
 * PayTrail Progressive Web App (PWA) Service Worker
 *
 * CACHE POLICY (Strict Privacy & Financial Isolation):
 * - Same-origin only: never intercepts external APIs (Supabase, Razorpay, PostHog, Sentry, Google, Turnstile).
 * - NEVER caches `/api/*`, `/auth/*`, `/login`, `/signup`, `/dashboard/*`, `/deals/*`, `/invoices/*`,
 *   `/brands/*`, `/settings/*`, `/studio/*`, `/checkout/*`, `/admin/*`, `/portal/*`, or private data.
 * - Private financial, deals, invoices, and auth responses are ALWAYS network-only.
 * - Only safe static shell assets and the `/offline` fallback page are cached.
 */

const CACHE_NAME = 'paytrail-static-v2';

// On localhost dev servers, /_next/static/ chunks mutate in place without new hashes.
// Never cache or serve stale Next.js dev chunks there; production caching is unchanged.
const isLocalDevHost =
  self.location.hostname === 'localhost' ||
  self.location.hostname === '127.0.0.1' ||
  self.location.hostname === '[::1]';

// Public static assets to pre-cache on install
const PRECACHE_ASSETS = [
  '/offline',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-icon-192.png',
  '/icons/maskable-icon-512.png',
  '/icons/icon.svg',
  '/images/logo-mark.webp',
  '/favicon.ico',
];

// Paths strictly excluded from caching (Privacy, Auth & Financial Security)
const EXCLUDED_PATHS = [
  '/api/',
  '/admin',
  '/auth/',
  '/login',
  '/signup',
  '/forgot-password',
  '/update-password',
  '/dashboard',
  '/deals',
  '/invoices',
  '/brands',
  '/settings',
  '/studio',
  '/checkout',
  '/onboarding',
  '/portal',
  '/privacy-center',
  '/data-request',
  '/help',
  '/u/',
  '/design-system',
];

const INLINE_OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Offline | PayTrail</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0B0B0B;color:#FAF7F2;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
    .card{max-width:420px;border:2px solid #27272A;border-radius:16px;padding:32px;background:#141414}
    h1{font-size:24px;margin:0 0 12px}
    p{font-size:14px;color:#A1A1AA;line-height:1.5;margin:0 0 20px}
    button{background:#FF5A1F;color:#0B0B0B;border:none;border-radius:10px;padding:12px 20px;font-weight:700;cursor:pointer}
  </style>
</head>
<body>
  <div class="card">
    <h1>You're offline</h1>
    <p>Check your internet connection to access live PayTrail deals, invoices, and reminders.</p>
    <button onclick="location.reload()">Try Again</button>
  </div>
</body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        // Guarantee /offline is fetched cleanly; precache remaining assets individually so one blip never aborts install
        await Promise.allSettled(
          PRECACHE_ASSETS.map((assetUrl) =>
            fetch(assetUrl, { cache: 'reload' }).then((res) => {
              if (res && res.ok) {
                return cache.put(assetUrl, res);
              }
              return undefined;
            })
          )
        );
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('paytrail-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(async () => {
        if (isLocalDevHost) {
          const cache = await caches.open(CACHE_NAME);
          const cachedRequests = await cache.keys();
          await Promise.all(
            cachedRequests
              .filter((req) => new URL(req.url).pathname.startsWith('/_next/static/'))
              .map((req) => cache.delete(req))
          );
        }
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // 1. Only handle GET requests (never intercept POST/PUT/PATCH/DELETE mutations)
  if (request.method !== 'GET') {
    return;
  }

  // 2. Strict Same-Origin Boundary: never intercept Supabase, Razorpay, PostHog, Sentry, Google, Turnstile, etc.
  if (url.origin !== self.location.origin) {
    return;
  }

  // 3. Never cache service worker script or manifest responses in runtime cache
  if (url.pathname === '/sw.js' || url.pathname === '/manifest.webmanifest') {
    return;
  }

  // 3b. Never serve or store stale Next.js dev chunks on localhost
  if (isLocalDevHost && url.pathname.startsWith('/_next/static/')) {
    return;
  }

  // 4. Strict Security Boundary: never cache API, auth, or private financial routes
  if (EXCLUDED_PATHS.some((prefix) => url.pathname.startsWith(prefix))) {
    return;
  }

  // 5. Navigation requests: Network-first with /offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedFallback = await cache.match('/offline');
        if (cachedFallback) {
          return cachedFallback;
        }
        return new Response(INLINE_OFFLINE_HTML, {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      })
    );
    return;
  }

  // 6. Safe immutable/static assets only: Stale-While-Revalidate
  const isStaticAsset =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/screenshots/') ||
    /\.(svg|png|jpg|jpeg|webp|ico|woff2?)$/i.test(url.pathname);

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            const contentType = networkResponse.headers.get('content-type') || '';
            const isSafeResponse =
              networkResponse.status === 200 &&
              networkResponse.type === 'basic' &&
              !contentType.includes('text/html');

            if (isSafeResponse) {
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
  }
});
