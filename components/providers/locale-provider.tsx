'use client';

import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { Locale, Dictionary, getDictionary, getTranslation, isValidLocale, DEFAULT_LOCALE } from '@/lib/i18n';

interface LocaleContextType {
  locale: Locale;
  setLocale: (newLocale: Locale) => void;
  t: (path: string, params?: Record<string, string | number>) => string;
  dictionary: Dictionary;
}

const LocaleContext = createContext<LocaleContextType | undefined>(undefined);

export function LocaleProvider({
  children,
  initialLocale,
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (initialLocale && isValidLocale(initialLocale)) {
      return initialLocale;
    }
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('paytrail_locale');
      if (isValidLocale(stored)) return stored;

      // Check cookie
      const cookieMatch = document.cookie.match(/paytrail_locale=([^;]+)/);
      if (cookieMatch && isValidLocale(cookieMatch[1])) {
        return cookieMatch[1] as Locale;
      }
    }
    return DEFAULT_LOCALE;
  });

  const setLocale = (newLocale: Locale) => {
    if (!isValidLocale(newLocale)) return;
    setLocaleState(newLocale);

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('paytrail_locale', newLocale);
        document.cookie = `paytrail_locale=${newLocale}; path=/; max-age=31536000; SameSite=Lax`;
        document.documentElement.lang = newLocale === 'hi-en' ? 'en' : newLocale;
      } catch {
        // Ignore storage restrictions
      }
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      document.documentElement.lang = locale === 'hi-en' ? 'en' : locale;
    }
  }, [locale]);

  const dictionary = useMemo(() => getDictionary(locale), [locale]);

  const t = useMemo(() => {
    return (path: string, params?: Record<string, string | number>) => {
      return getTranslation(locale, path, params);
    };
  }, [locale]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t, dictionary }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error('useLocale must be used within a LocaleProvider');
  }
  return context;
}
