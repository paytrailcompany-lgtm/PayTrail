export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PwaPlatform = 'windows' | 'macos' | 'android' | 'ios' | 'other';

export type PwaBrowser =
  | 'edge'
  | 'chrome'
  | 'brave'
  | 'samsung'
  | 'firefox'
  | 'safari'
  | 'in-app'
  | 'other';

export type PwaInstallStatus =
  | 'checking'
  | 'available'
  | 'installed'
  | 'accepted'
  | 'dismissed'
  | 'unsupported';

export type PwaPromptResult = 'accepted' | 'dismissed' | 'unavailable' | 'error';

export interface PlatformInfo {
  platform: PwaPlatform;
  browser: PwaBrowser;
  isInAppBrowser: boolean;
  supportsBeforeInstallPromptFeature: boolean;
  supportsServiceWorker: boolean;
  hasNavigatorStandalone: boolean;
}

export const DEFAULT_PLATFORM_INFO: PlatformInfo = Object.freeze({
  platform: 'other',
  browser: 'other',
  isInAppBrowser: false,
  supportsBeforeInstallPromptFeature: false,
  supportsServiceWorker: false,
  hasNavigatorStandalone: false,
});

export function arePlatformInfosEqual(a: PlatformInfo, b: PlatformInfo): boolean {
  return (
    a.platform === b.platform &&
    a.browser === b.browser &&
    a.isInAppBrowser === b.isInAppBrowser &&
    a.supportsBeforeInstallPromptFeature === b.supportsBeforeInstallPromptFeature &&
    a.supportsServiceWorker === b.supportsServiceWorker &&
    a.hasNavigatorStandalone === b.hasNavigatorStandalone
  );
}

/**
 * Creates a referentially stable snapshot getter compatible with React's
 * `useSyncExternalStore`. Repeated reads return the exact same object reference
 * until at least one underlying field changes.
 */
export function createPlatformInfoSnapshotCache(detect: () => PlatformInfo): () => PlatformInfo {
  let cached: PlatformInfo | null = null;
  return () => {
    const next = detect();
    if (cached && arePlatformInfosEqual(cached, next)) {
      return cached;
    }
    cached = Object.freeze({ ...next });
    return cached;
  };
}

const getClientPlatformInfoSnapshot = createPlatformInfoSnapshotCache(() =>
  typeof window === 'undefined' ? DEFAULT_PLATFORM_INFO : detectPlatformInfo()
);

export function getCachedPlatformInfo(): PlatformInfo {
  if (typeof window === 'undefined') {
    return DEFAULT_PLATFORM_INFO;
  }
  return getClientPlatformInfoSnapshot();
}

export function getServerPlatformInfo(): PlatformInfo {
  return DEFAULT_PLATFORM_INFO;
}

interface NavigatorWithUAData extends Navigator {
  standalone?: boolean;
  userAgentData?: {
    platform?: string;
    mobile?: boolean;
    brands?: Array<{ brand: string; version: string }>;
  };
}

/**
 * Checks whether the web app is currently running in an installed standalone
 * window/app mode. Pure and safe for SSR (returns false when window is absent).
 */
export function detectStandaloneMode(win?: Window | null): boolean {
  const targetWindow = win ?? (typeof window !== 'undefined' ? window : null);
  if (!targetWindow) return false;

  try {
    if (typeof targetWindow.matchMedia === 'function') {
      const displayModes = [
        '(display-mode: standalone)',
        '(display-mode: window-controls-overlay)',
        '(display-mode: minimal-ui)',
      ];
      if (displayModes.some((query) => targetWindow.matchMedia(query).matches)) {
        return true;
      }
    }
  } catch {
    // Ignore matchMedia errors in restricted contexts
  }

  try {
    const nav = targetWindow.navigator as NavigatorWithUAData | undefined;
    if (nav?.standalone === true) {
      return true;
    }
  } catch {
    // Ignore navigator access errors
  }

  return false;
}

/**
 * Checks whether the current origin satisfies the secure-context requirement
 * for service workers and PWA installation (HTTPS or localhost loopback).
 */
export function isSecurePwaContext(loc?: Pick<Location, 'protocol' | 'hostname'> | null): boolean {
  const targetLocation = loc ?? (typeof window !== 'undefined' ? window.location : null);
  if (!targetLocation) return true;

  if (targetLocation.protocol === 'https:') return true;

  const host = targetLocation.hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

/**
 * Feature-detection-first platform and browser identification used strictly to
 * show tailored installation instructions — never to block programmatic install.
 */
export function detectPlatformInfo(
  nav?: Navigator | null,
  win?: Window | null
): PlatformInfo {
  const targetWindow = win ?? (typeof window !== 'undefined' ? window : null);
  const targetNav = (nav ?? targetWindow?.navigator ?? null) as NavigatorWithUAData | null;

  const supportsBeforeInstallPromptFeature = Boolean(
    targetWindow && 'onbeforeinstallprompt' in targetWindow
  );
  const supportsServiceWorker = Boolean(targetNav && 'serviceWorker' in targetNav);
  const hasNavigatorStandalone = Boolean(targetNav && 'standalone' in targetNav);

  if (!targetNav) {
    return {
      platform: 'other',
      browser: 'other',
      isInAppBrowser: false,
      supportsBeforeInstallPromptFeature,
      supportsServiceWorker,
      hasNavigatorStandalone,
    };
  }

  const ua = (targetNav.userAgent || '').toLowerCase();
  const uaDataPlatform = (targetNav.userAgentData?.platform || '').toLowerCase();
  const legacyPlatform = (targetNav.platform || '').toLowerCase();
  const maxTouchPoints = Number(targetNav.maxTouchPoints || 0);
  const brands = (targetNav.userAgentData?.brands || []).map((b) => b.brand.toLowerCase());

  // Platform detection: prefer structured userAgentData.platform, then touch capability + UA
  let platform: PwaPlatform = 'other';
  if (
    /iphone|ipad|ipod/.test(ua) ||
    ((uaDataPlatform.includes('mac') || legacyPlatform.includes('mac')) && maxTouchPoints > 1)
  ) {
    platform = 'ios';
  } else if (uaDataPlatform.includes('android') || /android/.test(ua)) {
    platform = 'android';
  } else if (uaDataPlatform.includes('win') || /windows/.test(ua)) {
    platform = 'windows';
  } else if (uaDataPlatform.includes('mac') || /macintosh|mac os x/.test(ua)) {
    platform = 'macos';
  }

  // Detect common social/messaging embedded webviews that block PWA install prompts
  const isInAppBrowser =
    /instagram|fban|fbav|fb_iab|linkedinapp|micromessenger|line\/|twitter|wv\)|; wv/.test(ua);

  // Browser detection: prefer userAgentData brands where present, then UA tokens
  let browser: PwaBrowser = 'other';
  if (isInAppBrowser) {
    browser = 'in-app';
  } else if (
    brands.some((b) => b.includes('microsoft edge')) ||
    /edg\/|edga\/|edgios\//.test(ua)
  ) {
    browser = 'edge';
  } else if (brands.some((b) => b.includes('brave'))) {
    browser = 'brave';
  } else if (/samsungbrowser/.test(ua)) {
    browser = 'samsung';
  } else if (/firefox|fxios/.test(ua)) {
    browser = 'firefox';
  } else if (
    brands.some((b) => b.includes('google chrome') || b.includes('chromium')) ||
    (/chrome|crios/.test(ua) && !/opr\/|opera/.test(ua))
  ) {
    browser = 'chrome';
  } else if (/safari/.test(ua) && !/chrome|crios|android|fxios|edg/.test(ua)) {
    browser = 'safari';
  }

  return {
    platform,
    browser,
    isInAppBrowser,
    supportsBeforeInstallPromptFeature,
    supportsServiceWorker,
    hasNavigatorStandalone,
  };
}

export function getPlatformLabel(platform: PwaPlatform): string {
  switch (platform) {
    case 'windows':
      return 'Windows';
    case 'macos':
      return 'macOS';
    case 'android':
      return 'Android';
    case 'ios':
      return 'iPhone / iPad';
    default:
      return 'Other device';
  }
}

export function getBrowserLabel(browser: PwaBrowser): string {
  switch (browser) {
    case 'edge':
      return 'Microsoft Edge';
    case 'chrome':
      return 'Google Chrome';
    case 'brave':
      return 'Brave';
    case 'samsung':
      return 'Samsung Internet';
    case 'firefox':
      return 'Firefox';
    case 'safari':
      return 'Safari';
    case 'in-app':
      return 'In-app browser';
    default:
      return 'your browser';
  }
}
