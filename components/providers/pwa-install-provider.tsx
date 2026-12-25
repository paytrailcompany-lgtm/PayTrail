'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  DEFAULT_PLATFORM_INFO,
  detectPlatformInfo,
  detectStandaloneMode,
  getCachedPlatformInfo,
  getServerPlatformInfo,
  isSecurePwaContext,
  type BeforeInstallPromptEvent,
  type PlatformInfo,
  type PwaInstallStatus,
  type PwaPromptResult,
} from '@/lib/pwa/install-manager';
import { trackPwaEvent } from '@/lib/analytics';

export interface PwaInstallContextValue {
  mounted: boolean;
  isInstalled: boolean;
  canPrompt: boolean;
  isPrompting: boolean;
  status: PwaInstallStatus;
  lastError: string | null;
  platformInfo: PlatformInfo;
  isSecureContext: boolean;
  promptInstall: (source?: string) => Promise<PwaPromptResult>;
  clearError: () => void;
}

const FALLBACK_CONTEXT_VALUE: PwaInstallContextValue = {
  mounted: false,
  isInstalled: false,
  canPrompt: false,
  isPrompting: false,
  status: 'checking',
  lastError: null,
  platformInfo: DEFAULT_PLATFORM_INFO,
  isSecureContext: true,
  promptInstall: async () => 'unavailable',
  clearError: () => {},
};

const PwaInstallContext = createContext<PwaInstallContextValue>(FALLBACK_CONTEXT_VALUE);

const emptySubscribe = () => () => {};
const getMountedSnapshot = () => true;
const getMountedServerSnapshot = () => false;
const getStandaloneSnapshot = () => detectStandaloneMode();
const getStandaloneServerSnapshot = () => false;
const getSecureContextSnapshot = () => isSecurePwaContext();
const getSecureContextServerSnapshot = () => true;

const STANDALONE_MEDIA_QUERIES = [
  '(display-mode: standalone)',
  '(display-mode: window-controls-overlay)',
  '(display-mode: minimal-ui)',
] as const;

export function subscribeStandaloneChange(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }

  const subscriptions: MediaQueryList[] = [];
  for (const query of STANDALONE_MEDIA_QUERIES) {
    try {
      const mql = window.matchMedia(query);
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onChange);
        subscriptions.push(mql);
      }
    } catch {
      // Ignore unsupported media queries
    }
  }

  return () => {
    for (const mql of subscriptions) {
      mql.removeEventListener('change', onChange);
    }
  };
}

export interface PwaInstallProviderProps {
  children: ReactNode;
}

/**
 * Single app-wide PWA installation manager.
 * - Captures `beforeinstallprompt` once and shares availability across nav, hero, CTA, footer, and `/install`.
 * - Tracks `appinstalled` and standalone display mode accurately (never assumes install from button click).
 * - Safe during SSR and prevents hydration mismatches via `useSyncExternalStore`.
 */
export function PwaInstallProvider({ children }: PwaInstallProviderProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getMountedSnapshot,
    getMountedServerSnapshot
  );
  const standaloneSnapshot = useSyncExternalStore(
    subscribeStandaloneChange,
    getStandaloneSnapshot,
    getStandaloneServerSnapshot
  );
  const platformInfo = useSyncExternalStore(
    emptySubscribe,
    getCachedPlatformInfo,
    getServerPlatformInfo
  );
  const secureContext = useSyncExternalStore(
    emptySubscribe,
    getSecureContextSnapshot,
    getSecureContextServerSnapshot
  );

  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const promptingRef = useRef(false);
  const promptTrackedRef = useRef(false);

  const [hasDeferredPrompt, setHasDeferredPrompt] = useState(false);
  const [appInstalledEventFired, setAppInstalledEventFired] = useState(false);
  const [isPrompting, setIsPrompting] = useState(false);
  const [outcomeStatus, setOutcomeStatus] = useState<'none' | 'accepted' | 'dismissed'>('none');
  const [lastError, setLastError] = useState<string | null>(null);

  const isInstalled = standaloneSnapshot || appInstalledEventFired;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
      setHasDeferredPrompt(true);
      setLastError(null);
      setOutcomeStatus((prev) => (prev === 'dismissed' ? 'none' : prev));

      if (!promptTrackedRef.current) {
        promptTrackedRef.current = true;
        const info = detectPlatformInfo();
        trackPwaEvent({
          event: 'pwa_install_prompt_available',
          properties: {
            platform: info.platform,
            browser: info.browser,
          },
        });
      }
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      promptingRef.current = false;
      setHasDeferredPrompt(false);
      setIsPrompting(false);
      setAppInstalledEventFired(true);
      setOutcomeStatus('none');
      setLastError(null);

      const info = detectPlatformInfo();
      trackPwaEvent({
        event: 'pwa_app_installed',
        properties: {
          platform: info.platform,
          browser: info.browser,
        },
      });
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(
    async (source = 'unknown'): Promise<PwaPromptResult> => {
      const promptEvent = deferredPromptRef.current;

      trackPwaEvent({
        event: 'pwa_install_button_clicked',
        properties: {
          source,
          prompt_available: Boolean(promptEvent),
          already_installed: isInstalled,
          platform: platformInfo.platform,
          browser: platformInfo.browser,
        },
      });

      if (isInstalled) {
        return 'unavailable';
      }

      if (!promptEvent || promptingRef.current) {
        return 'unavailable';
      }

      // Consume the single-use browser prompt immediately to prevent double-invocation
      deferredPromptRef.current = null;
      setHasDeferredPrompt(false);
      promptingRef.current = true;
      setIsPrompting(true);
      setLastError(null);

      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;

        if (choice.outcome === 'accepted') {
          // Do NOT claim installed yet — wait for the browser's `appinstalled` event
          setOutcomeStatus('accepted');
          trackPwaEvent({
            event: 'pwa_install_accepted',
            properties: {
              source,
              platform: platformInfo.platform,
              browser: platformInfo.browser,
            },
          });
          return 'accepted';
        }

        setOutcomeStatus('dismissed');
        trackPwaEvent({
          event: 'pwa_install_dismissed',
          properties: {
            source,
            platform: platformInfo.platform,
            browser: platformInfo.browser,
          },
        });
        return 'dismissed';
      } catch {
        setLastError(
          'Your browser could not open the installation prompt. Use the manual browser steps below instead.'
        );
        return 'error';
      } finally {
        promptingRef.current = false;
        setIsPrompting(false);
      }
    },
    [isInstalled, platformInfo.browser, platformInfo.platform]
  );

  const clearError = useCallback(() => setLastError(null), []);

  const canPrompt = mounted && !isInstalled && hasDeferredPrompt;

  const status: PwaInstallStatus = useMemo(() => {
    if (!mounted) return 'checking';
    if (isInstalled) return 'installed';
    if (outcomeStatus === 'accepted') return 'accepted';
    if (canPrompt) return 'available';
    if (outcomeStatus === 'dismissed') return 'dismissed';
    return 'unsupported';
  }, [canPrompt, isInstalled, mounted, outcomeStatus]);

  const value = useMemo<PwaInstallContextValue>(
    () => ({
      mounted,
      isInstalled,
      canPrompt,
      isPrompting,
      status,
      lastError,
      platformInfo,
      isSecureContext: secureContext,
      promptInstall,
      clearError,
    }),
    [
      canPrompt,
      clearError,
      isInstalled,
      isPrompting,
      lastError,
      mounted,
      platformInfo,
      promptInstall,
      secureContext,
      status,
    ]
  );

  return <PwaInstallContext.Provider value={value}>{children}</PwaInstallContext.Provider>;
}

export function usePwaInstall(): PwaInstallContextValue {
  return useContext(PwaInstallContext);
}
