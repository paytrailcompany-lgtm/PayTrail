'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { captureUtmFromCurrentUrl } from '@/lib/utm';
import { initPostHog, isAnalyticsConsentGranted, trackPageView } from '@/lib/analytics';
import { AnalyticsConsentBanner } from '@/components/shared/analytics-consent-banner';

/**
 * Client analytics bootstrap:
 * - Captures first-touch UTM attribution in sessionStorage (zero cookies, zero PII).
 * - Initializes PostHog safely when NEXT_PUBLIC_POSTHOG_KEY is configured.
 * - Sends pageviews only when explicit analytics consent has been granted.
 */
export function AnalyticsProvider() {
  const pathname = usePathname();

  useEffect(() => {
    initPostHog();
  }, []);

  useEffect(() => {
    if (!pathname) return;
    captureUtmFromCurrentUrl();
    if (isAnalyticsConsentGranted()) {
      trackPageView(pathname, true);
    }
  }, [pathname]);

  return <AnalyticsConsentBanner />;
}
