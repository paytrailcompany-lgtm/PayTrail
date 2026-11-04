'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { RotateCw, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FullScreenLoaderProps {
  message?: string;
  subMessage?: string;
  timeoutMs?: number;
  onTimeout?: () => void;
  className?: string;
}

export function FullScreenLoader({
  message = 'Initializing PayTrail...',
  subMessage,
  timeoutMs = 4500,
  onTimeout,
  className,
}: FullScreenLoaderProps) {
  const [isDelayed, setIsDelayed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsDelayed(true);
      if (onTimeout) {
        onTimeout();
      }
    }, timeoutMs);

    return () => clearTimeout(timer);
  }, [timeoutMs, onTimeout]);

  const handleRefresh = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading PayTrail application"
      className={cn(
        'fixed inset-0 z-50 flex flex-col items-center justify-center min-h-screen w-screen bg-[#0B0B0B] text-foreground select-none overflow-hidden px-4 animate-in fade-in duration-200',
        className
      )}
    >
      {/* Background Ambience: Subtle Radial Orange Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -z-10 size-80 sm:size-96 bg-gradient-to-br from-brand/15 via-transparent to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* Viewport Perfectly Centered Column */}
      <div className="flex flex-col items-center text-center max-w-sm mx-auto">
        {/* PayTrail Logo Badge (Preserving Original Proportions) */}
        <div className="relative size-16 sm:size-20 rounded-2xl bg-white border border-white/20 shadow-2xl flex items-center justify-center p-2 sm:p-2.5 overflow-hidden transition-transform duration-300 animate-pulse-glow">
          <Image
            src="/images/logo-mark.webp"
            alt="PayTrail Logo"
            width={64}
            height={64}
            priority
            className="w-full h-full object-contain"
          />
        </div>

        {/* Brand Wordmark & Tagline */}
        <div className="flex flex-col items-center mt-5">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-xl sm:text-2xl font-black tracking-tight text-white leading-none">
              Pay<span className="text-brand">Trail</span>
            </span>
            <span className="size-1.5 rounded-full bg-brand animate-pulse" />
          </div>

          <span className="text-[9px] sm:text-[10px] font-mono font-bold tracking-[0.24em] text-[#929292] uppercase mt-1 leading-none">
            Creator Finance
          </span>
        </div>

        {/* Minimal Animated Orange Progress Line */}
        <div className="mt-7 w-32 sm:w-40 h-0.5 bg-white/10 rounded-full overflow-hidden relative">
          <div className="absolute inset-y-0 w-20 bg-gradient-to-r from-transparent via-brand to-transparent rounded-full animate-loading-sweep" />
        </div>

        {/* Understated Status Message */}
        <p className="text-xs text-[#929292] font-mono mt-3 transition-opacity duration-300">
          {message}
        </p>

        {subMessage && (
          <p className="text-[11px] text-[#71717A] mt-1 max-w-xs">
            {subMessage}
          </p>
        )}

        {/* Delayed Fallback (Appears if loading takes longer than 4.5s) */}
        {isDelayed && (
          <div className="mt-6 flex flex-col items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <p className="text-xs text-muted-foreground font-mono">
              Taking a little longer than expected...
            </p>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleRefresh}
                className="text-[11px] h-7 border-white/20 bg-white/5 hover:bg-white/10 text-white gap-1.5"
              >
                <RotateCw className="size-3" />
                <span>Refresh</span>
              </Button>

              <Link
                href="/dashboard"
                className={cn(
                  buttonVariants({ variant: 'ghost', size: 'xs' }),
                  'text-[11px] h-7 text-[#929292] hover:text-white gap-1'
                )}
              >
                <span>Go to Dashboard</span>
                <ArrowRight className="size-3" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
