'use client';

import * as React from 'react';
import { useState, useSyncExternalStore } from 'react';
import { X } from 'lucide-react';
import { siteConfig } from '@/lib/site-config';
import { WhatsAppIcon } from '@/components/shared/social-icons';
import { cn } from '@/lib/utils';

interface FloatingWhatsAppButtonProps {
  className?: string;
  customMessage?: string;
}

const emptySubscribe = () => () => {};

function getDismissedSnapshot(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return sessionStorage.getItem('paytrail_wa_dismissed') === 'true';
  } catch {
    return false;
  }
}

/**
 * Floating WhatsApp Click-to-Chat Button
 *
 * Positioned on public landing & pricing pages.
 * Dismissible per browsing session via sessionStorage.
 * Completely hidden if no WhatsApp number is configured.
 */
export function FloatingWhatsAppButton({
  className,
  customMessage = 'Hi PayTrail Support! I have a question about getting started with creator payment tracking.',
}: FloatingWhatsAppButtonProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const initialDismissed = useSyncExternalStore(emptySubscribe, getDismissedSnapshot, () => true);
  const [userDismissed, setUserDismissed] = useState(false);

  if (!mounted || initialDismissed || userDismissed) return null;
  if (!siteConfig.hasWhatsApp) return null;

  const chatUrl =
    siteConfig.whatsappNumber
      ? `https://wa.me/${siteConfig.whatsappNumber}?text=${encodeURIComponent(customMessage)}`
      : siteConfig.defaultWhatsAppUrl;

  if (!chatUrl) return null;

  const handleDismiss = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setUserDismissed(true);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        sessionStorage.setItem('paytrail_wa_dismissed', 'true');
      }
    } catch {
      // ignore storage write errors
    }
  };

  return (
    <div
      className={cn(
        'fixed bottom-6 right-4 sm:bottom-8 sm:right-8 z-40 flex items-center group animate-in fade-in slide-in-from-bottom-4 duration-300',
        className
      )}
    >
      <div className="relative flex items-center">
        {/* Main WhatsApp Action Link */}
        <a
          href={chatUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 px-3.5 sm:px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-foreground shadow-hard hover:shadow-hard-orange transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 font-bold text-xs sm:text-sm select-none touch-manipulation"
          aria-label="Chat with PayTrail Support on WhatsApp (opens in a new tab)"
        >
          <WhatsAppIcon className="size-5 shrink-0 text-white" />
          <span className="hidden sm:inline">Chat with us</span>
          <span className="sm:hidden font-mono text-xs">WhatsApp</span>
        </a>

        {/* Dismiss Button */}
        <button
          type="button"
          onClick={handleDismiss}
          className="ml-1.5 p-1 rounded-full bg-background/90 hover:bg-background border border-foreground/30 text-muted-foreground hover:text-foreground shadow-xs transition-colors"
          title="Dismiss WhatsApp shortcut"
          aria-label="Dismiss WhatsApp shortcut"
        >
          <X className="size-3" />
        </button>
      </div>
    </div>
  );
}
