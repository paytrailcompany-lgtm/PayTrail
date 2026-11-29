'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { Globe } from 'lucide-react';
import { SUPPORTED_LOCALES, type Locale } from '@/lib/i18n/types';

interface AuthHeaderProps {
  currentAction?: 'login' | 'signup';
  currentLocale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
}

export function AuthHeader({
  currentAction = 'login',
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
    <header className="w-full border-b border-[#E5E2DC] dark:border-[#262626] px-4 sm:px-8 py-3.5 flex items-center justify-between bg-[#FAF7F2]/90 dark:bg-[#0A0A0A]/90 backdrop-blur-md sticky top-0 z-40 transition-colors">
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

      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Top-Bar Language Selector */}
        <div className="relative flex items-center">
          <select
            id="auth-lang-selector"
            aria-label="Select display language"
            value={locale}
            onChange={handleLocaleChange}
            className="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-[#E5E2DC] dark:border-[#262626] bg-white dark:bg-[#141414] text-zinc-700 dark:text-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]/40 cursor-pointer shadow-2xs"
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
            href="/login"
            className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-[#E5E2DC] dark:border-[#262626] bg-white dark:bg-[#141414] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shadow-2xs"
          >
            Log in
          </Link>
        ) : (
          <Link
            href="/signup"
            className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#FF5A1F] hover:bg-[#E04810] text-[#0A0A0A] font-bold transition-colors shadow-2xs"
          >
            Sign up
          </Link>
        )}
      </div>
    </header>
  );
}
