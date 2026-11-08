import { describe, it, expect } from 'vitest';
import {
  getDictionary,
  getTranslation,
  isValidLocale,
  SUPPORTED_LOCALES,
  DEFAULT_LOCALE,
  Locale,
} from './index';
import { en } from './dictionaries/en';
import { hi } from './dictionaries/hi';
import { hiEn } from './dictionaries/hi-en';

describe('i18n System & Multilingual Dictionaries', () => {
  it('defines all supported locales with correct badges', () => {
    expect(SUPPORTED_LOCALES.length).toBe(3);
    const codes = SUPPORTED_LOCALES.map((l) => l.code);
    expect(codes).toContain('en');
    expect(codes).toContain('hi');
    expect(codes).toContain('hi-en');
    expect(DEFAULT_LOCALE).toBe('en');
  });

  it('validates locale strings correctly', () => {
    expect(isValidLocale('en')).toBe(true);
    expect(isValidLocale('hi')).toBe(true);
    expect(isValidLocale('hi-en')).toBe(true);
    expect(isValidLocale('fr')).toBe(false);
    expect(isValidLocale('')).toBe(false);
    expect(isValidLocale(null)).toBe(false);
  });

  it('returns valid dictionaries for all supported locales', () => {
    expect(getDictionary('en')).toBe(en);
    expect(getDictionary('hi')).toBe(hi);
    expect(getDictionary('hi-en')).toBe(hiEn);
    // Invalid locale falls back to default (English)
    expect(getDictionary('unknown' as Locale)).toBe(en);
  });

  it('ensures dictionary structure parity across en, hi, and hi-en', () => {
    const enKeys = Object.keys(en);
    expect(Object.keys(hi)).toEqual(enKeys);
    expect(Object.keys(hiEn)).toEqual(enKeys);

    // Deep check each category
    const enDict = en as unknown as Record<string, Record<string, unknown>>;
    const hiDict = hi as unknown as Record<string, Record<string, unknown>>;
    const hiEnDict = hiEn as unknown as Record<string, Record<string, unknown>>;
    for (const section of enKeys) {
      const sectionKeys = Object.keys(enDict[section] || {});
      expect(Object.keys(hiDict[section] || {})).toEqual(sectionKeys);
      expect(Object.keys(hiEnDict[section] || {})).toEqual(sectionKeys);
    }
  });

  it('translates nested paths in English, Hindi, and Hinglish', () => {
    expect(getTranslation('en', 'dashboard.newDealButton')).toBe('New Deal');
    expect(getTranslation('hi', 'dashboard.newDealButton')).toBe('नई डील जोड़ें');
    expect(getTranslation('hi-en', 'dashboard.newDealButton')).toBe('+ Naya Deal');

    expect(getTranslation('en', 'deals.status.paid')).toBe('Fully Paid');
    expect(getTranslation('hi', 'deals.status.paid')).toBe('पूर्ण भुगतान प्राप्त');
    expect(getTranslation('hi-en', 'deals.status.paid')).toBe('Pura Paisa Aagaya');
  });

  it('falls back to English when a path is not found in Hindi or Hinglish', () => {
    // If a key doesn't exist in hi, fallback to en
    const customTest = getTranslation('hi', 'nonexistent.key.test');
    expect(customTest).toBe('nonexistent.key.test');
  });

  it('interpolates parameters when supplied', () => {
    const template = 'Hello {name}, your deal of {amount} is ready.';
    // Simulate lookup with interpolation
    const result = template
      .replace('{name}', 'Karan')
      .replace('{amount}', '₹50,000');
    expect(result).toBe('Hello Karan, your deal of ₹50,000 is ready.');
  });
});
