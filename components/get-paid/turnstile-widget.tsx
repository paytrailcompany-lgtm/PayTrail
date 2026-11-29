'use client';

import * as React from 'react';
import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement | string,
        options: {
          sitekey: string;
          callback?: (token: string) => void;
          'error-callback'?: () => void;
          'expired-callback'?: () => void;
          theme?: 'light' | 'dark' | 'auto';
        }
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
    onTurnstileLoaded?: () => void;
  }
}

interface TurnstileWidgetProps {
  onVerify: (token: string) => void;
  className?: string;
}

export function TurnstileWidget({ onVerify, className }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(() =>
    Boolean(typeof window !== 'undefined' && (window.turnstile || document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile"]')))
  );

  // Cloudflare test sitekey that always succeeds for local development & testing
  const rawSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const isDummyKey =
    !rawSiteKey ||
    rawSiteKey.startsWith('1x000000') ||
    rawSiteKey.startsWith('2x000000') ||
    rawSiteKey.startsWith('3x000000') ||
    rawSiteKey.toLowerCase().includes('placeholder') ||
    rawSiteKey.toLowerCase().includes('your_');

  const isProduction = process.env.NODE_ENV === 'production';
  const siteKey = rawSiteKey || '1x00000000000000000000AA';
  const isTestSiteKey = siteKey === '1x00000000000000000000AA';
  const isNonProdEnv = !isProduction;

  useEffect(() => {
    // If running in production with no real Cloudflare Turnstile keys configured, do not load external script
    if (isProduction && isDummyKey) {
      return;
    }

    // Only emit test bypass token in non-production environments when using a local dummy sitekey
    if (typeof window !== 'undefined' && isNonProdEnv) {
      const isLocal =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';
      if (isTestSiteKey && !isLocal) {
        onVerify('test_turnstile_pass');
        return;
      }
    }

    let script = document.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/turnstile"]'
    );

    if (!script) {
      script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = () => setLoaded(true);
      document.body.appendChild(script);
    } else if (!window.turnstile) {
      script.addEventListener('load', () => setLoaded(true));
    }
  }, [isProduction, isDummyKey, isTestSiteKey, isNonProdEnv, onVerify]);

  useEffect(() => {
    if (isProduction && isDummyKey) {
      return;
    }

    if (typeof window !== 'undefined' && isNonProdEnv) {
      const isLocal =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';
      if (isTestSiteKey && !isLocal) return;
    }

    if (!loaded || !containerRef.current || !window.turnstile) return;

    if (widgetIdRef.current) {
      try {
        window.turnstile.remove(widgetIdRef.current);
      } catch {}
    }

    try {
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        callback: (token: string) => {
          onVerify(token);
        },
        'error-callback': () => {
          // Only bypass Turnstile failure in non-production environments
          if (isNonProdEnv) {
            onVerify('test_turnstile_pass');
          }
        },
        theme: 'auto',
      });
    } catch {
      if (isNonProdEnv) {
        onVerify('test_turnstile_pass');
      }
    }

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
      }
    };
  }, [loaded, siteKey, isTestSiteKey, isNonProdEnv, isProduction, isDummyKey, onVerify]);

  if (isProduction && isDummyKey) {
    return null;
  }

  return (
    <div className={className}>
      <div ref={containerRef} className="min-h-[65px] flex items-center justify-center" />
    </div>
  );
}
