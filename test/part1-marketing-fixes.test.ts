import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { extractUtmParams, extractReferrerHost } from '@/lib/utm';
import {
  initPostHog,
  trackPageView,
  identifyAnalyticsUser,
  getAnalyticsConsentStatus,
} from '@/lib/analytics';

describe('Part 1 Marketing, Routing & Analytics Readiness', () => {
  it('extracts and sanitizes UTM parameters without empty keys or oversized strings', () => {
    const longVal = 'a'.repeat(200);
    const utms = extractUtmParams(
      `?utm_source=instagram&utm_medium=paid_social&utm_campaign=${longVal}&utm_term=&foo=bar`
    );
    expect(utms.utm_source).toBe('instagram');
    expect(utms.utm_medium).toBe('paid_social');
    expect(utms.utm_campaign?.length).toBe(120);
    expect(utms.utm_term).toBeUndefined();
    expect((utms as Record<string, unknown>).foo).toBeUndefined();
  });

  it('extracts safe http/https referrer host only', () => {
    expect(extractReferrerHost('https://www.instagram.com/reel/abc')).toBe('www.instagram.com');
    expect(extractReferrerHost('javascript:alert(1)')).toBeUndefined();
    expect(extractReferrerHost('not-a-url')).toBeUndefined();
  });

  it('keeps PostHog helpers safe no-ops in server/unconfigured environments', () => {
    expect(initPostHog()).toBe(false);
    expect(trackPageView('/', false)).toBe(false);
    expect(identifyAnalyticsUser('anon-id', false)).toBe(false);
    expect(getAnalyticsConsentStatus()).toBe('unset');
  });

  it('allows /demo, /security, and /opengraph-image publicly in middleware', () => {
    const middlewareSrc = fs.readFileSync(
      path.join(process.cwd(), 'lib/supabase/middleware.ts'),
      'utf8'
    );
    expect(middlewareSrc).toContain("cleanPath === '/demo'");
    expect(middlewareSrc).toContain("cleanPath === '/security'");
    expect(middlewareSrc).toContain("path === '/opengraph-image'");
    expect(middlewareSrc).toContain("path === '/twitter-image'");
  });

  it('exposes cross-origin CORP headers for /opengraph-image in next.config.ts', () => {
    const nextConfigSrc = fs.readFileSync(
      path.join(process.cwd(), 'next.config.ts'),
      'utf8'
    );
    expect(nextConfigSrc).toContain("source: '/opengraph-image'");
    expect(nextConfigSrc).toContain("value: 'cross-origin'");
  });

  it('guards AnalyticsConsentBanner off admin and portal routes', () => {
    const bannerSrc = fs.readFileSync(
      path.join(process.cwd(), 'components/shared/analytics-consent-banner.tsx'),
      'utf8'
    );
    expect(bannerSrc).toContain("pathname?.startsWith('/admin')");
    expect(bannerSrc).toContain("pathname?.startsWith('/portal')");
    expect(bannerSrc).toContain('isPostHogConfigured()');
    expect(bannerSrc).toContain('Decline');
    expect(bannerSrc).toContain('Accept');
  });
});
