'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { Globe } from 'lucide-react';
import { SUPPORTED_LOCALES, type Locale } from '@/lib/i18n/types';

interface AuthHeaderProps {
  currentAction?: 'login' | 'signup';
  actionHref?: string;
  actionLabel?: string;
  currentLocale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
}

export function AuthHeader({
  currentAction = 'login',
  actionHref,
  actionLabel,
  currentLocale = 'en',
  onLocaleChange,
}: AuthHeaderProps) {
  const [locale, setLocale] = React.useState<Locale>(currentLocale);

  const handleLocaleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextLocale = e.target.value as Locale;
    setLocale(nextLocale);
    if (onLocaleChange) {
      onLocaleChange(nextLocale);
    }
  };

  return (
    <header className="w-full h-16 border-b border-[var(--auth-card-border)] px-4 sm:px-8 flex items-center justify-between bg-[var(--auth-header-bg)] backdrop-blur-md sticky top-0 z-40 transition-colors">
      <Link href="/" className="flex items-center gap-2.5 group">
        <div className="w-8 h-8 rounded-xl bg-[#0A0A0A] dark:bg-white flex items-center justify-center p-1.5 shadow-xs group-hover:scale-105 transition-transform overflow-hidden">
          <Image
            src="/images/logo-mark.webp"
            alt="PayTrail"
            width={28}
            height={28}
            className="w-full h-full object-contain"
          />
        </div>
        <span className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          PayTrail
        </span>
      </Link>

      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Top-Bar Language Selector */}
        <div className="relative flex items-center">
          <select
            id="auth-lang-selector"
            aria-label="Select display language"
            value={locale}
            onChange={handleLocaleChange}
            className="h-9 text-xs font-semibold px-3 rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-card-bg)] text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]/40 cursor-pointer shadow-2xs"
          >
            {SUPPORTED_LOCALES.map((loc) => (
              <option key={loc.code} value={loc.code}>
                {loc.label}
              </option>
            ))}
          </select>
        </div>

        {/* Theme Toggle */}
        <ThemeToggle variant="dropdown" />

        {/* Header Action Button */}
        {currentAction === 'login' ? (
          <Link
            href={actionHref || '/login'}
            className="h-9 inline-flex items-center whitespace-nowrap shrink-0 text-xs font-semibold px-3 sm:px-3.5 rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-card-bg)] text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shadow-2xs"
          >
            {actionLabel || 'Log in'}
          </Link>
        ) : (
          <Link
            href={actionHref || '/signup'}
            className="h-9 inline-flex items-center whitespace-nowrap shrink-0 text-xs px-3 sm:px-4 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#FF7A30] hover:brightness-105 text-[#0A0A0A] font-bold transition-all shadow-2xs"
          >
            {actionLabel || 'Sign up'}
          </Link>
        )}
      </div>
    </header>
  );
}
