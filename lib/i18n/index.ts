import { Locale, Dictionary, SUPPORTED_LOCALES, DEFAULT_LOCALE } from './types';
import { en } from './dictionaries/en';
import { hi } from './dictionaries/hi';
import { hiEn } from './dictionaries/hi-en';

export * from './types';

const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  hi,
  'hi-en': hiEn,
};

/**
 * Returns the full typed dictionary for a given locale, with fallback to English.
 */
export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] || DICTIONARIES[DEFAULT_LOCALE];
}

/**
 * Validates if a string is a supported locale code.
 */
export function isValidLocale(code: unknown): code is Locale {
  return typeof code === 'string' && ['en', 'hi', 'hi-en'].includes(code);
}

/**
 * Deep key lookup in dictionary with clean fallback to English.
 * Example: `t(locale, 'dashboard.collectedThisMonth')`
 */
export function getTranslation(
  locale: Locale,
  path: string,
  params?: Record<string, string | number>
): string {
  const primaryDict = getDictionary(locale);
  const fallbackDict = getDictionary(DEFAULT_LOCALE);

  let val = resolvePath(primaryDict, path);
  if (val === undefined || val === null) {
    val = resolvePath(fallbackDict, path);
  }

  if (typeof val !== 'string') {
    return path; // Return key path if not found in dictionary
  }

  if (!params) {
    return val;
  }

  // Replace {variable} placeholders with params
  return Object.entries(params).reduce((str, [k, v]) => {
    return str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
  }, val);
}

function resolvePath(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== 'object') return undefined;
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current === undefined || current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}
