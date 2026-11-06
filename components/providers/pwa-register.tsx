'use client';

import { useEffect } from 'react';
import { logger } from '@/lib/logger';

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Only register service worker if supported
    if ('serviceWorker' in navigator && process.env.NODE_ENV !== 'test') {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/' })
          .then((registration) => {
            logger.info('PWA Service Worker registered successfully', {
              scope: registration.scope,
            });

            // Check for service worker updates
            registration.onupdatefound = () => {
              const installingWorker = registration.installing;
              if (installingWorker) {
                installingWorker.onstatechange = () => {
                  if (
                    installingWorker.state === 'installed' &&
                    navigator.serviceWorker.controller
                  ) {
                    logger.info('New PayTrail PWA version available');
                  }
                };
              }
            };
          })
          .catch((error) => {
            // Service workers may fail in incognito or restricted iframes, do not crash app
            logger.warn('Service Worker registration skipped or failed', {
              error: error?.message,
            });
          });
      });
    }
  }, []);

  return null;
}
