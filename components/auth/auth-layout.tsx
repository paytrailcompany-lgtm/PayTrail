'use client';

import * as React from 'react';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthBrushBackdrop } from '@/components/auth/auth-brush-backdrop';
import type { Locale } from '@/lib/i18n/types';

interface AuthLayoutProps {
  /** Header CTA route mode */
  headerAction?: 'login' | 'signup';
  /** Optional href override for header CTA to preserve plan/redirect query params */
  headerActionHref?: string;
  /** Optional override for header CTA button text */
  headerActionLabel?: string;
  currentLocale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
  /** Left brand panel content (headline, product preview cards, mascot, benefits) */
  leftPanel?: React.ReactNode;
  /** Optional compact mobile/tablet header content rendered above the auth card */
  mobileBanner?: React.ReactNode;
  /** Right auth card content */
  children: React.ReactNode;
  /** Accessible label for the auth card section */
  cardAriaLabel?: string;
  /** Optional max-width override for wider wizards (e.g. onboarding) */
  cardMaxWidthClassName?: string;
}

/**
 * Shared split-screen layout for all PayTrail authentication & onboarding screens.
 * Uses a 55/45 split on desktop (>= 1024px) calibrated to fit within 100dvh,
 * and a form-first single-column layout on tablet and mobile.
 */
export function AuthLayout({
  headerAction = 'signup',
  headerActionHref,
  headerActionLabel,
  currentLocale,
  onLocaleChange,
  leftPanel,
  mobileBanner,
  children,
  cardAriaLabel = 'Authentication card',
  cardMaxWidthClassName = 'max-w-[440px]',
}: AuthLayoutProps) {
  return (
    <div className="min-h-dvh lg:h-dvh flex flex-col bg-[var(--auth-bg-base)] text-zinc-900 dark:text-zinc-50 overflow-x-hidden selection:bg-[#FF5A1F]/20 selection:text-[#C2410C] dark:selection:text-[#FF8A4C]">
      <AuthHeader
        currentAction={headerAction}
        actionHref={headerActionHref}
        actionLabel={headerActionLabel}
        currentLocale={currentLocale}
        onLocaleChange={onLocaleChange}
      />

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[55fr_45fr] lg:p-4 xl:p-5 lg:gap-5 min-h-0">
        {/* Left Brand Panel (55% on desktop, rounded rectangle matching card) */}
        <section
          aria-label="PayTrail product overview"
          className="hidden lg:flex relative flex-col justify-center bg-[var(--auth-bg-left)] rounded-[28px] sm:rounded-[32px] border border-[var(--auth-card-border)] shadow-[var(--auth-card-shadow)] px-8 xl:px-10 py-5 overflow-visible"
        >
          <div className="absolute inset-0 rounded-[28px] sm:rounded-[32px] overflow-hidden pointer-events-none">
            <AuthBrushBackdrop />
          </div>
          <div className="relative z-10 w-full max-w-[600px] mx-auto">
            {leftPanel}
          </div>
        </section>

        {/* Right Auth Panel (45% on desktop, 100% on tablet/mobile) */}
        <section
          aria-label={cardAriaLabel}
          className="relative flex flex-col items-center justify-center px-4 sm:px-6 lg:px-2 py-4 sm:py-6 lg:py-2 lg:overflow-y-auto pb-safe bg-[var(--auth-bg-base)]"
        >
          {/* Optional compact mobile/tablet brand banner */}
          {mobileBanner && (
            <div className="w-full max-w-[440px] lg:hidden mb-4">
              {mobileBanner}
            </div>
          )}

          {/* Frosted Glass Auth Card */}
          <div
            className={`w-full ${cardMaxWidthClassName} rounded-[28px] sm:rounded-[30px] bg-[var(--auth-card-bg)] backdrop-blur-xl border border-[var(--auth-card-border)] shadow-[var(--auth-card-shadow)] p-6 sm:p-8 lg:p-9 animate-auth-fade-up`}
          >
            {children}
          </div>
        </section>
      </main>
    </div>
  );
}
