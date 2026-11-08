'use client';

import { useState, useCallback, useSyncExternalStore } from 'react';

function subscribe(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getSnapshot() {
  return navigator.onLine;
}

function getServerSnapshot() {
  return true;
}

export function useNetworkStatus() {
  const browserOnline = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [manualOverride, setManualOverride] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(false);

  const isOnline = manualOverride !== null ? manualOverride : browserOnline;

  const checkConnection = useCallback(async (): Promise<boolean> => {
    setIsChecking(true);
    try {
      const res = await fetch(`/favicon.ico?_ping=${Date.now()}`, {
        method: 'HEAD',
        cache: 'no-store',
      });
      const online = res.ok || res.status < 500;
      setManualOverride(online);
      setIsChecking(false);
      return online;
    } catch {
      setManualOverride(false);
      setIsChecking(false);
      return false;
    }
  }, []);

  return {
    isOnline,
    isChecking,
    checkConnection,
  };
}
