import { enNotice } from './en';
import { hiNotice } from './hi';
import { hinglishNotice } from './hinglish';
import type { LocalizedPrivacyNotice } from './types';
import type { NoticeLocale } from '../types';

const noticeRegistry: Record<string, LocalizedPrivacyNotice> = {
  en: enNotice,
  hi: hiNotice,
  hinglish: hinglishNotice,
};

/**
 * Extensible notice resolver supporting Eighth Schedule languages.
 * Falls back to English if the requested language is pending translation.
 */
export function getPrivacyNotice(locale: string = 'en'): LocalizedPrivacyNotice {
  const normalized = locale.toLowerCase().trim();
  if (noticeRegistry[normalized]) {
    return noticeRegistry[normalized];
  }

  // Handle common aliases (e.g. hi-en -> hinglish)
  if (normalized === 'hi-en' || normalized === 'hi_en') {
    return hinglishNotice;
  }

  return enNotice;
}

export function getAllNoticeLocales(): { code: NoticeLocale; label: string; requiresReview?: boolean }[] {
  return [
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'हिंदी (Hindi)', requiresReview: true },
    { code: 'hinglish', label: 'Hinglish (Conversational)', requiresReview: true },
  ];
}
