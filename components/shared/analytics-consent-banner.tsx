'use client';

import * as React from 'react';
import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  getAnalyticsConsentStatus,
  isPostHogConfigured,
  setAnalyticsConsent,
  trackPageView,
} from '@/lib/analytics';
import { Button } from '@/components/ui/button';

const emptySubscribe = () => () => {};

/**
 * Minimal, DPDP-friendly analytics consent banner.
 * - Renders ONLY when PostHog is configured and consent is still 'unset'.
 * - Never renders on /admin or /portal routes.
 * - Anchored bottom-left so it never overlaps the floating WhatsApp or network banners.
 */
export function AnalyticsConsentBanner() {
  const pathname = usePathname();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const storedStatus = useSyncExternalStore(
    emptySubscribe,
    getAnalyticsConsentStatus,
    () => 'granted' as const
  );
  const [dismissed, setDismissed] = useState(false);

  if (!mounted || dismissed) return null;
  if (!isPostHogConfigured()) return null;
  if (storedStatus !== 'unset') return null;
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/portal')) {
    return null;
  }

  const handleChoice = (granted: boolean) => {
    setAnalyticsConsent(granted);
    setDismissed(true);
    if (granted && pathname) {
      trackPageView(pathname, true);
    }
  };

  return (
    <div
      role="region"
      aria-label="Analytics consent"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm z-40 rounded-xl border-2 border-foreground bg-card/95 backdrop-blur-md p-3.5 shadow-hard text-xs animate-in fade-in slide-in-from-bottom-3 duration-200"
    >
      <p className="text-foreground/90 leading-relaxed">
        Help us improve PayTrail with privacy-friendly analytics. No PAN, GSTIN, bank, or contact details are ever collected.{' '}
        <Link href="/privacy" className="font-semibold text-brand-dark underline underline-offset-2">
          Privacy Policy
        </Link>
      </p>
      <div className="mt-3 flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handleChoice(false)}
          className="h-8 px-3 text-xs font-semibold touch-manipulation"
        >
          Decline
        </Button>
        <Button
          type="button"
          variant="brand"
          size="sm"
          onClick={() => handleChoice(true)}
          className="h-8 px-3 text-xs font-bold touch-manipulation"
        >
          Accept
        </Button>
      </div>
    </div>
  );
}
