'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { useNetworkStatus } from './use-network-status';
import { WifiOff, CheckCircle2, RotateCw } from 'lucide-react';
import { cn } from '@/lib/utils';

export function NetworkStatusBanner() {
  const { isOnline, checkConnection, isChecking } = useNetworkStatus();
  const [showRestored, setShowRestored] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const handleOnline = () => {
      setShowRestored(true);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setShowRestored(false), 4000);
    };

    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (isOnline && !showRestored) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        'fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl border shadow-xl text-xs font-medium animate-in slide-in-from-bottom-3 duration-200 backdrop-blur-md',
        !isOnline
          ? 'bg-[#141414]/95 text-amber-400 border-amber-500/40 shadow-amber-950/20'
          : 'bg-[#141414]/95 text-emerald-400 border-emerald-500/40 shadow-emerald-950/20'
      )}
    >
      {!isOnline ? (
        <>
          <div className="flex items-center gap-2">
            <WifiOff className="size-4 animate-pulse text-amber-400" />
            <span className="font-semibold text-white">You&apos;re offline</span>
          </div>
          <span className="text-zinc-400 hidden sm:inline">• Check your connection</span>
          <button
            type="button"
            onClick={() => checkConnection()}
            disabled={isChecking}
            className="ml-1 px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 flex items-center gap-1 font-mono text-[11px] transition-colors"
          >
            <RotateCw className={cn('size-3', isChecking && 'animate-spin')} />
            <span>{isChecking ? 'Checking...' : 'Retry'}</span>
          </button>
        </>
      ) : (
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-4 text-emerald-400" />
          <span className="font-semibold text-white">Connection restored</span>
        </div>
      )}
    </div>
  );
}
