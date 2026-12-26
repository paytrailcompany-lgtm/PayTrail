import * as React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { useMobileTheme } from '@mobile/lib/theme';
import { useAuth } from '@mobile/auth/auth-context';

const ROOT_PATHS = new Set(['/dashboard', '/login', '/']);

/**
 * Coordinates native Android behavior inside the locally bundled Capacitor shell:
 * - Status bar styling synced with PayTrail light/dark theme.
 * - Splash screen dismissal once React renders.
 * - Android hardware back-button navigation across HashRouter screens.
 * - Secure `online.paytrail.app://auth/callback` deep-link handling for Google OAuth.
 */
export function NativeBridge() {
  const { resolvedTheme } = useMobileTheme();
  const { handleOAuthDeepLink } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const locationRef = React.useRef(location.pathname);
  React.useEffect(() => {
    locationRef.current = location.pathname;
  }, [location.pathname]);

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const isDark = resolvedTheme === 'dark';
    void StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
    void StatusBar.setBackgroundColor({ color: isDark ? '#0B0B0B' : '#FAF7F2' }).catch(() => {});
  }, [resolvedTheme]);

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    void SplashScreen.hide().catch(() => {});

    // Handle cold-start deep links if the app was launched directly from an OAuth callback
    void App.getLaunchUrl()
      .then((launch) => {
        if (launch?.url) {
          void handleOAuthDeepLink(launch.url);
        }
      })
      .catch(() => {});

    const backPromise = App.addListener('backButton', () => {
      if (ROOT_PATHS.has(locationRef.current)) {
        void App.exitApp();
      } else {
        navigate(-1);
      }
    });

    const urlPromise = App.addListener('appUrlOpen', (event) => {
      if (event?.url) {
        void handleOAuthDeepLink(event.url);
      }
    });

    return () => {
      void backPromise.then((h) => h.remove());
      void urlPromise.then((h) => h.remove());
    };
  }, [handleOAuthDeepLink, navigate]);

  return null;
}
