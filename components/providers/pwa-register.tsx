'use client';

import { useEffect } from 'react';
import { logger } from '@/lib/logger';

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV === 'test') return;

    let activeRegistration: ServiceWorkerRegistration | null = null;
    let isUnmounted = false;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && activeRegistration) {
        void activeRegistration.update().catch(() => {});
      }
    };

    const register = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((registration) => {
          if (isUnmounted) return;
          activeRegistration = registration;

          logger.info('PWA Service Worker registered successfully', {
            scope: registration.scope,
          });

          // Handle waiting worker cleanly when a new version installs
          registration.onupdatefound = () => {
            const installingWorker = registration.installing;
            if (!installingWorker) return;

            installingWorker.onstatechange = () => {
              if (
                installingWorker.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                logger.info('New PayTrail PWA version installed; activating update');
                installingWorker.postMessage({ type: 'SKIP_WAITING' });
              }
            };
          };
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          logger.warn('Service Worker registration skipped or failed', {
            error: message,
          });
        });
    };

    // Guard against the load event having already fired before hydration completes
    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isUnmounted = true;
      window.removeEventListener('load', register);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return null;
}
