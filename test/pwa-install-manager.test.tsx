import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_PLATFORM_INFO,
  createPlatformInfoSnapshotCache,
  detectPlatformInfo,
  detectStandaloneMode,
  getBrowserLabel,
  getCachedPlatformInfo,
  getPlatformLabel,
  getServerPlatformInfo,
  isSecurePwaContext,
  type PlatformInfo,
} from '@/lib/pwa/install-manager';
import { InstallPayTrailButton } from '@/components/pwa/install-paytrail-button';
import { InstallGuideView } from '@/components/pwa/install-guide-view';
import {
  PwaInstallProvider,
  subscribeStandaloneChange,
} from '@/components/providers/pwa-install-provider';
import { trackPwaEvent } from '@/lib/analytics';

function makeMockWindow(options: {
  standaloneMedia?: boolean;
  minimalUiMedia?: boolean;
  iosStandalone?: boolean;
  hasBeforeInstallPrompt?: boolean;
}) {
  return {
    matchMedia: (query: string) => ({
      matches:
        (query === '(display-mode: standalone)' && Boolean(options.standaloneMedia)) ||
        (query === '(display-mode: minimal-ui)' && Boolean(options.minimalUiMedia)),
    }),
    navigator: options.iosStandalone ? { standalone: true } : {},
    ...(options.hasBeforeInstallPrompt ? { onbeforeinstallprompt: null } : {}),
  } as unknown as Window;
}

function makeMockNavigator(options: {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  uaDataPlatform?: string;
  brands?: Array<{ brand: string; version: string }>;
  serviceWorker?: boolean;
  standalone?: boolean;
}) {
  return {
    userAgent: options.userAgent ?? '',
    platform: options.platform ?? '',
    maxTouchPoints: options.maxTouchPoints ?? 0,
    ...(options.uaDataPlatform || options.brands
      ? {
          userAgentData: {
            platform: options.uaDataPlatform,
            brands: options.brands,
          },
        }
      : {}),
    ...(options.serviceWorker ? { serviceWorker: {} } : {}),
    ...(options.standalone !== undefined ? { standalone: options.standalone } : {}),
  } as unknown as Navigator;
}

describe('PWA Install Manager Helpers', () => {
  it('detects standalone mode safely across matchMedia, navigator.standalone, and SSR', () => {
    expect(detectStandaloneMode(null)).toBe(false);
    expect(detectStandaloneMode(makeMockWindow({}))).toBe(false);
    expect(detectStandaloneMode(makeMockWindow({ standaloneMedia: true }))).toBe(true);
    expect(detectStandaloneMode(makeMockWindow({ minimalUiMedia: true }))).toBe(true);
    expect(detectStandaloneMode(makeMockWindow({ iosStandalone: true }))).toBe(true);
  });

  it('checks secure context correctly for HTTPS and localhost', () => {
    expect(isSecurePwaContext({ protocol: 'https:', hostname: 'www.paytrail.online' })).toBe(true);
    expect(isSecurePwaContext({ protocol: 'http:', hostname: 'localhost' })).toBe(true);
    expect(isSecurePwaContext({ protocol: 'http:', hostname: '127.0.0.1' })).toBe(true);
    expect(isSecurePwaContext({ protocol: 'http:', hostname: 'www.paytrail.online' })).toBe(false);
  });

  it('detects Windows Edge, Windows Chrome, macOS Safari, Android Chrome, iOS/iPadOS, and Firefox', () => {
    const winEdge = detectPlatformInfo(
      makeMockNavigator({
        uaDataPlatform: 'Windows',
        brands: [{ brand: 'Microsoft Edge', version: '132' }],
        serviceWorker: true,
      }),
      makeMockWindow({ hasBeforeInstallPrompt: true })
    );
    expect(winEdge.platform).toBe('windows');
    expect(winEdge.browser).toBe('edge');
    expect(winEdge.supportsBeforeInstallPromptFeature).toBe(true);
    expect(winEdge.supportsServiceWorker).toBe(true);

    const winChrome = detectPlatformInfo(
      makeMockNavigator({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
        serviceWorker: true,
      }),
      makeMockWindow({ hasBeforeInstallPrompt: true })
    );
    expect(winChrome.platform).toBe('windows');
    expect(winChrome.browser).toBe('chrome');

    const macSafari = detectPlatformInfo(
      makeMockNavigator({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 0,
      }),
      makeMockWindow({})
    );
    expect(macSafari.platform).toBe('macos');
    expect(macSafari.browser).toBe('safari');
    expect(macSafari.supportsBeforeInstallPromptFeature).toBe(false);

    const ipadOs = detectPlatformInfo(
      makeMockNavigator({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 5,
        standalone: false,
      }),
      makeMockWindow({})
    );
    expect(ipadOs.platform).toBe('ios');
    expect(ipadOs.hasNavigatorStandalone).toBe(true);

    const androidChrome = detectPlatformInfo(
      makeMockNavigator({
        userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
        serviceWorker: true,
      }),
      makeMockWindow({ hasBeforeInstallPrompt: true })
    );
    expect(androidChrome.platform).toBe('android');
    expect(androidChrome.browser).toBe('chrome');

    const desktopFirefox = detectPlatformInfo(
      makeMockNavigator({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
        serviceWorker: true,
      }),
      makeMockWindow({})
    );
    expect(desktopFirefox.platform).toBe('windows');
    expect(desktopFirefox.browser).toBe('firefox');
    expect(desktopFirefox.supportsBeforeInstallPromptFeature).toBe(false);

    const instagramInApp = detectPlatformInfo(
      makeMockNavigator({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Mobile Instagram 330.0',
      }),
      makeMockWindow({})
    );
    expect(instagramInApp.platform).toBe('ios');
    expect(instagramInApp.isInAppBrowser).toBe(true);
    expect(instagramInApp.browser).toBe('in-app');

    expect(getPlatformLabel('windows')).toBe('Windows');
    expect(getPlatformLabel('ios')).toBe('iPhone / iPad');
    expect(getBrowserLabel('edge')).toBe('Microsoft Edge');
    expect(getBrowserLabel('safari')).toBe('Safari');
  });

  it('keeps PWA analytics strictly consent-gated', () => {
    expect(
      trackPwaEvent({
        event: 'pwa_install_button_clicked',
        consentGranted: false,
        properties: { source: 'navbar_desktop' },
      })
    ).toBe(false);

    expect(
      trackPwaEvent({
        event: 'pwa_install_button_clicked',
        consentGranted: true,
        properties: { source: 'navbar_desktop', email: 'secret@example.com' },
      })
    ).toBe(true);
  });

  it('caches platformInfo snapshots referentially until underlying state changes', () => {
    let current: PlatformInfo = {
      platform: 'windows',
      browser: 'chrome',
      isInAppBrowser: false,
      supportsBeforeInstallPromptFeature: true,
      supportsServiceWorker: true,
      hasNavigatorStandalone: false,
    };

    // Always returns a fresh object literal, mimicking detectPlatformInfo()
    const getSnapshot = createPlatformInfoSnapshotCache(() => ({ ...current }));

    const first = getSnapshot();
    const second = getSnapshot();
    expect(second).toBe(first);
    expect(Object.is(first, second)).toBe(true);

    // Mutate an underlying field -> should produce a new cached reference
    current = { ...current, supportsBeforeInstallPromptFeature: false };
    const updated = getSnapshot();
    const updatedAgain = getSnapshot();
    expect(updated).not.toBe(first);
    expect(updated.supportsBeforeInstallPromptFeature).toBe(false);
    expect(updatedAgain).toBe(updated);
    expect(Object.is(updated, updatedAgain)).toBe(true);

    // SSR snapshot functions must always return the same frozen fallback reference
    expect(getServerPlatformInfo()).toBe(DEFAULT_PLATFORM_INFO);
    expect(getCachedPlatformInfo()).toBe(DEFAULT_PLATFORM_INFO);
    expect(Object.isFrozen(DEFAULT_PLATFORM_INFO)).toBe(true);
  });

  it('uses cached module-level snapshots in PwaInstallProvider and never calls detectPlatformInfo inline', () => {
    const providerSrc = fs.readFileSync(
      path.join(process.cwd(), 'components/providers/pwa-install-provider.tsx'),
      'utf8'
    );
    expect(providerSrc).toContain('getCachedPlatformInfo');
    expect(providerSrc).toContain('getServerPlatformInfo');
    expect(providerSrc).not.toMatch(/useSyncExternalStore\([\s\S]*?=>\s*detectPlatformInfo\(/);
    expect(providerSrc).toContain("'(display-mode: standalone)'");
    expect(providerSrc).toContain("'(display-mode: window-controls-overlay)'");
    expect(providerSrc).toContain("'(display-mode: minimal-ui)'");
  });

  it('subscribes to display-mode changes without synchronous updates and cleans up all listeners', () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    const listeners = new Map<string, Set<() => void>>();

    (globalThis as { window?: unknown }).window = {
      matchMedia: (query: string) => ({
        matches: false,
        addEventListener: (type: string, cb: () => void) => {
          if (type !== 'change') return;
          if (!listeners.has(query)) listeners.set(query, new Set());
          listeners.get(query)!.add(cb);
        },
        removeEventListener: (type: string, cb: () => void) => {
          if (type !== 'change') return;
          listeners.get(query)?.delete(cb);
        },
      }),
    };

    try {
      let changeCount = 0;
      const unsubscribe = subscribeStandaloneChange(() => {
        changeCount += 1;
      });

      // Must NOT fire synchronously during subscribe
      expect(changeCount).toBe(0);
      expect(listeners.get('(display-mode: standalone)')?.size).toBe(1);
      expect(listeners.get('(display-mode: window-controls-overlay)')?.size).toBe(1);
      expect(listeners.get('(display-mode: minimal-ui)')?.size).toBe(1);

      // Firing a change event triggers onChange once
      listeners.get('(display-mode: standalone)')?.forEach((cb) => cb());
      expect(changeCount).toBe(1);

      // Unsubscribing removes every listener cleanly
      unsubscribe();
      expect(listeners.get('(display-mode: standalone)')?.size).toBe(0);
      expect(listeners.get('(display-mode: window-controls-overlay)')?.size).toBe(0);
      expect(listeners.get('(display-mode: minimal-ui)')?.size).toBe(0);
    } finally {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it('prevents the service worker from caching stale Next.js dev chunks on localhost', () => {
    const sw = fs.readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf8');
    expect(sw).toContain('isLocalDevHost');
    expect(sw).toContain("url.pathname.startsWith('/_next/static/')");
    expect(sw).toContain("self.location.hostname === 'localhost'");
  });
});

describe('PWA Install UI Components (SSR & State Safety)', () => {
  it('renders InstallPayTrailButton as an accessible link to /install during SSR without hydration risk', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        PwaInstallProvider,
        null,
        React.createElement(InstallPayTrailButton, {
          source: 'navbar_desktop',
          label: 'Install PayTrail',
          compactLabel: 'Install',
        })
      )
    );
    expect(html).toContain('href="/install"');
    expect(html).toContain('Install PayTrail');
    expect(html).toContain('Install');
  });

  it('renders /install guide view with Windows Edge/Chrome, platform tabs, troubleshooting, and back links', () => {
    const html = renderToStaticMarkup(
      React.createElement(PwaInstallProvider, null, React.createElement(InstallGuideView))
    );
    expect(html).toContain('Install ');
    expect(html).toContain('Windows');
    expect(html).toContain('macOS');
    expect(html).toContain('Android');
    expect(html).toContain('iPhone / iPad');
    expect(html).toContain('Other browsers');
    expect(html).toContain('Microsoft Edge');
    expect(html).toContain('Google Chrome');
    expect(html).toContain('Browser Menu');
    expect(html).toContain('Troubleshooting');
    expect(html).toContain('Back to PayTrail home');
    expect(html).toContain('href="/demo"');
    expect(html).toContain('href="/tools"');
    expect(html).toContain('href="/signup"');
    expect(html).not.toContain('PayTrail.sideload.msix');
  });

  it('never marks the app installed prematurely when user accepts prompt before appinstalled fires', () => {
    const providerSrc = fs.readFileSync(
      path.join(process.cwd(), 'components/providers/pwa-install-provider.tsx'),
      'utf8'
    );
    expect(providerSrc).toContain('deferredPromptRef.current = null;');
    expect(providerSrc).toContain("setOutcomeStatus('accepted');");
    expect(providerSrc).not.toMatch(/outcome\s*===\s*'accepted'[\s\S]{0,120}setAppInstalledEventFired\(true\)/);
    expect(providerSrc).toMatch(/trackPwaEvent\(\{\s*event:\s*'pwa_install_accepted'/);
    expect(providerSrc).toMatch(/trackPwaEvent\(\{\s*event:\s*'pwa_install_dismissed'/);
  });

  it('wires InstallPayTrailButton into mobile menu, hero link row, and footer while keeping desktop navbar uncluttered', () => {
    const navSrc = fs.readFileSync(
      path.join(process.cwd(), 'components/landing/landing-navbar.tsx'),
      'utf8'
    );
    const heroSrc = fs.readFileSync(
      path.join(process.cwd(), 'components/landing/hero-section.tsx'),
      'utf8'
    );
    const footerSrc = fs.readFileSync(
      path.join(process.cwd(), 'components/landing/landing-footer.tsx'),
      'utf8'
    );

    expect(navSrc).not.toContain('source="navbar_desktop"');
    expect(navSrc).toContain('source="navbar_mobile"');
    expect(heroSrc).toContain('source="hero"');
    expect(footerSrc).toContain('source="footer_cta"');
    expect(footerSrc).toContain('href="/install"');
  });
});
