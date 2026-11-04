'use client';

import * as React from 'react';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Button, buttonVariants } from '@/components/ui/button';
import { useNetworkStatus } from './use-network-status';
import {
  Compass,
  WifiOff,
  ServerCrash,
  ShieldAlert,
  ArrowRight,
  ArrowLeft,
  RotateCw,
  LayoutDashboard,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type ErrorType = '404' | 'network' | '500' | '503';

export interface ErrorStateViewProps {
  type?: ErrorType;
  title?: string;
  description?: string;
  errorCode?: string | number;
  digest?: string;
  onRetry?: () => void;
  showBack?: boolean;
  showDashboard?: boolean;
  className?: string;
}

const ERROR_CONFIGS = {
  '404': {
    code: '404',
    badge: 'Page Not Found',
    heading: "Looks like you've lost your trail.",
    description:
      "The page you're looking for doesn't exist, has been moved, or is no longer available.",
    icon: Compass,
    iconColor: 'text-brand',
    badgeVariant: 'brand',
  },
  network: {
    code: 'OFFLINE',
    badge: 'Network Disconnected',
    heading: "You're currently offline.",
    description:
      "We couldn't establish a connection. Please check your internet connection and try again.",
    icon: WifiOff,
    iconColor: 'text-amber-500',
    badgeVariant: 'amber',
  },
  '500': {
    code: '500',
    badge: 'Internal Server Error',
    heading: 'Something went wrong on our end.',
    description:
      "We're experiencing a temporary issue. Please try again in a moment.",
    icon: ServerCrash,
    iconColor: 'text-red-500',
    badgeVariant: 'red',
  },
  '503': {
    code: '503',
    badge: 'Service Unavailable',
    heading: 'PayTrail is temporarily unavailable.',
    description:
      "Our service is currently unavailable. We're working to restore things as quickly as possible.",
    icon: ShieldAlert,
    iconColor: 'text-brand',
    badgeVariant: 'brand',
  },
} as const;

export function ErrorStateView({
  type = '404',
  title,
  description,
  errorCode,
  digest,
  onRetry,
  showBack = true,
  showDashboard = true,
  className,
}: ErrorStateViewProps) {
  const router = useRouter();
  const config = ERROR_CONFIGS[type] || ERROR_CONFIGS['500'];
  const { isOnline, isChecking, checkConnection } = useNetworkStatus();
  const [retrying, setRetrying] = useState(false);
  const [copiedDigest, setCopiedDigest] = useState(false);

  const displayHeading = title || config.heading;
  const displayDescription = description || config.description;
  const displayCode = errorCode || config.code;
  const IconComponent = config.icon;

  const handleRetry = async () => {
    setRetrying(true);
    try {
      if (type === 'network') {
        const online = await checkConnection();
        if (online && onRetry) {
          onRetry();
        } else if (online) {
          router.refresh();
        }
      } else if (onRetry) {
        onRetry();
      } else {
        router.refresh();
      }
    } finally {
      setTimeout(() => setRetrying(false), 500);
    }
  };

  const handleGoBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/dashboard');
    }
  };

  const copyDigest = () => {
    if (!digest) return;
    navigator.clipboard.writeText(digest);
    setCopiedDigest(true);
    setTimeout(() => setCopiedDigest(false), 2000);
  };

  return (
    <div
      className={cn(
        'min-h-[85vh] w-full flex flex-col items-center justify-center p-4 sm:p-8 bg-background text-foreground selection:bg-brand selection:text-brand-foreground relative overflow-hidden',
        className
      )}
    >
      {/* Background Ambience: Subtle Radial Orange Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -z-10 size-[32rem] bg-gradient-to-br from-brand/10 via-transparent to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* Main Content Container */}
      <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center space-y-6">
        {/* PayTrail Top Brand Header */}
        <Link
          href="/"
          className="flex items-center gap-2.5 group transition-opacity hover:opacity-95 mb-2"
        >
          <div className="size-8 rounded-lg bg-white border border-black/10 dark:border-white/15 shadow-xs flex items-center justify-center p-0.5 overflow-hidden transition-transform duration-200 group-hover:scale-105">
            <Image
              src="/images/logo-mark.webp"
              alt="PayTrail"
              width={28}
              height={28}
              priority
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex flex-col text-left">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-bold tracking-tight text-foreground leading-none">
                Pay<span className="text-brand">Trail</span>
              </span>
              <span className="size-1 rounded-full bg-brand" />
            </div>
            <span className="text-[9px] font-mono font-bold tracking-[0.16em] text-muted-foreground uppercase mt-0.5 leading-none">
              Creator Finance
            </span>
          </div>
        </Link>

        {/* Central Visual Badge / Hero Illustration */}
        <div className="relative flex flex-col items-center">
          {/* Large Typographic Background Code (Editorial Styling) */}
          <span
            className="font-display text-7xl sm:text-9xl font-black tracking-tighter text-foreground/10 select-none leading-none -mb-10 sm:-mb-14"
            aria-hidden="true"
          >
            {displayCode}
          </span>

          {/* Foreground Illustration Node */}
          <div className="relative size-20 sm:size-24 rounded-2xl bg-card dark:bg-[#141414] border-2 border-foreground/15 dark:border-white/10 shadow-hard flex items-center justify-center p-4">
            <IconComponent
              className={cn('size-10 sm:size-12 stroke-[1.75]', config.iconColor)}
            />

            {/* Glowing Accent Ring */}
            <div className="absolute -top-1 -right-1 size-3 rounded-full bg-brand animate-pulse" />
          </div>
        </div>

        {/* Status Pill Badge */}
        <div className="pt-2">
          {type === 'network' ? (
            <div
              className={cn(
                'inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold border',
                isOnline
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
              )}
            >
              <span
                className={cn(
                  'size-2 rounded-full',
                  isOnline ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                )}
              />
              <span>
                {isOnline ? 'Connection Restored • Ready to Retry' : 'Offline • No Internet'}
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold uppercase tracking-wider border border-brand/30 bg-brand/10 text-brand-dark dark:text-brand">
              <span className="size-1.5 rounded-full bg-brand" />
              <span>
                {displayCode} • {config.badge}
              </span>
            </div>
          )}
        </div>

        {/* Text Content */}
        <div className="space-y-2.5 max-w-md">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {displayHeading}
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {displayDescription}
          </p>
        </div>

        {/* Optional Safe Digest Reference (No Stack Trace Leak) */}
        {digest && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-secondary/60 border border-border/80 text-[11px] font-mono text-muted-foreground">
            <span>Incident ID: {digest.slice(0, 16)}</span>
            <button
              type="button"
              onClick={copyDigest}
              className="text-foreground hover:text-brand transition-colors p-0.5"
              title="Copy Incident Reference"
            >
              {copiedDigest ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
            </button>
          </div>
        )}

        {/* Functional Interactive Actions */}
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          {/* Retry Button (for network, 500, 503) */}
          {(type === 'network' || type === '500' || type === '503' || onRetry) && (
            <Button
              type="button"
              onClick={handleRetry}
              disabled={retrying || isChecking}
              variant="brand"
              size="default"
              className="font-semibold gap-2 shadow-hard hover:shadow-hard-orange"
            >
              <RotateCw className={cn('size-4', (retrying || isChecking) && 'animate-spin')} />
              <span>
                {retrying || isChecking
                  ? 'Testing Connection...'
                  : type === 'network'
                  ? 'Retry Connection'
                  : 'Try Again'}
              </span>
            </Button>
          )}

          {/* Go to Dashboard */}
          {showDashboard && (
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({
                  variant: type === '404' ? 'brand' : 'neo',
                  size: 'default',
                }),
                'font-semibold gap-2'
              )}
            >
              <LayoutDashboard className="size-4" />
              <span>Go to Dashboard</span>
              <ArrowRight className="size-4" />
            </Link>
          )}

          {/* Go Back (with safe fallback) */}
          {showBack && (
            <Button
              type="button"
              onClick={handleGoBack}
              variant="outline"
              size="default"
              className="font-medium gap-1.5 border-border hover:border-foreground/30"
            >
              <ArrowLeft className="size-4" />
              <span>Go Back</span>
            </Button>
          )}
        </div>

        {/* Micro System Guarantee Footer */}
        <div className="pt-8 text-[11px] text-muted-foreground font-mono flex items-center justify-center gap-4">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="size-3 text-emerald-500" />
            Creator data encrypted
          </span>
          <span>•</span>
          <span>PayTrail Enterprise SLA</span>
        </div>
      </div>
    </div>
  );
}
