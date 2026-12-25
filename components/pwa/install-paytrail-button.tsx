'use client';

import Link from 'next/link';
import { Download, ExternalLink, Loader2 } from 'lucide-react';
import type { VariantProps } from 'class-variance-authority';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePwaInstall } from '@/components/providers/pwa-install-provider';
import { trackPwaEvent } from '@/lib/analytics';
import { cn } from '@/lib/utils';

export interface InstallPayTrailButtonProps
  extends VariantProps<typeof buttonVariants> {
  /** Identifies which UI surface triggered the click (e.g. 'navbar', 'hero', 'footer'). */
  source: string;
  /** Label shown before installation. */
  label?: string;
  /** Optional shorter label shown on tighter breakpoints when provided. */
  compactLabel?: string;
  /** Destination when PayTrail is already installed in standalone mode. */
  openHref?: string;
  /** Optional callback fired after user interaction (e.g. closing mobile drawer). */
  onAction?: () => void;
  className?: string;
}

/**
 * Reusable, accessible "Install PayTrail" CTA.
 * - Triggers the native browser PWA install prompt when available.
 * - Shows "Open PayTrail" once installed in standalone mode.
 * - Routes gracefully to `/install` when the browser does not expose a native prompt.
 * - Never renders a dead button or claims installation succeeded on click.
 */
export function InstallPayTrailButton({
  source,
  label = 'Install PayTrail',
  compactLabel,
  openHref = '/dashboard',
  variant = 'neo',
  size = 'default',
  onAction,
  className,
}: InstallPayTrailButtonProps) {
  const { mounted, isInstalled, canPrompt, isPrompting, platformInfo, promptInstall } =
    usePwaInstall();

  const labelContent = compactLabel ? (
    <>
      <span className="hidden xl:inline">{label}</span>
      <span className="inline xl:hidden">{compactLabel}</span>
    </>
  ) : (
    <span>{label}</span>
  );

  // Already installed: show a clean launcher action instead of another install button
  if (mounted && isInstalled) {
    return (
      <Link
        href={openHref}
        onClick={onAction}
        className={cn(
          buttonVariants({ variant, size }),
          'gap-1.5 font-semibold whitespace-nowrap touch-manipulation',
          className
        )}
      >
        <ExternalLink className="size-4 shrink-0" />
        <span>Open PayTrail</span>
      </Link>
    );
  }

  // Native install prompt is ready: invoke it directly
  if (canPrompt) {
    const handleClick = async () => {
      await promptInstall(source);
      onAction?.();
    };

    return (
      <Button
        type="button"
        variant={variant}
        size={size}
        disabled={isPrompting}
        aria-label={label}
        onClick={handleClick}
        className={cn(
          'gap-1.5 font-semibold whitespace-nowrap touch-manipulation',
          className
        )}
      >
        {isPrompting ? (
          <Loader2 className="size-4 animate-spin shrink-0" />
        ) : (
          <Download className="size-4 shrink-0" />
        )}
        {isPrompting ? <span>Opening…</span> : labelContent}
      </Button>
    );
  }

  // SSR or browser without programmatic prompt: direct to the rich /install guide
  return (
    <Link
      href="/install"
      aria-label={label}
      onClick={() => {
        if (mounted) {
          trackPwaEvent({
            event: 'pwa_install_button_clicked',
            properties: {
              source,
              prompt_available: false,
              already_installed: false,
              platform: platformInfo.platform,
              browser: platformInfo.browser,
            },
          });
        }
        onAction?.();
      }}
      className={cn(
        buttonVariants({ variant, size }),
        'gap-1.5 font-semibold whitespace-nowrap touch-manipulation',
        className
      )}
    >
      <Download className="size-4 shrink-0" />
      {labelContent}
    </Link>
  );
}
