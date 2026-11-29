'use client';

import * as React from 'react';
import Link from 'next/link';
import { X, Shield, Globe, ExternalLink } from 'lucide-react';
import { getPrivacyNotice, getAllNoticeLocales } from '@/lib/dpdp/notices/registry';
import type { NoticeLocale } from '@/lib/dpdp/types';

interface DataNoticeSheetProps {
  isOpen: boolean;
  onClose: () => void;
  initialLocale?: NoticeLocale;
}

export function DataNoticeSheet({ isOpen, onClose, initialLocale = 'en' }: DataNoticeSheetProps) {
  const [locale, setLocale] = React.useState<NoticeLocale>(initialLocale);
  const locales = getAllNoticeLocales();
  const notice = getPrivacyNotice(locale);
  const sheetRef = React.useRef<HTMLDivElement>(null);

  // Close on Escape key
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Lock body scroll when sheet is open
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="data-notice-title"
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        aria-hidden="true"
      />

      {/* Drawer Panel: Slide-up on mobile, slide-left on desktop */}
      <div
        ref={sheetRef}
        className="relative z-10 w-full sm:w-[480px] max-h-[88vh] sm:max-h-full bg-white dark:bg-[#141414] border-t sm:border-t-0 sm:border-l border-zinc-200 dark:border-zinc-800 p-6 sm:p-8 shadow-2xl flex flex-col justify-between overflow-y-auto animate-in slide-in-from-bottom sm:slide-in-from-right duration-250 rounded-t-3xl sm:rounded-none"
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#FF5A1F]/10 text-[#FF5A1F] flex items-center justify-center">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <h3 id="data-notice-title" className="font-display font-bold text-lg text-zinc-900 dark:text-zinc-50">
                  Data Notice Summary
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Plain-language overview of how your information is handled
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close data notice"
              className="p-2 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Language Selector Inside Sheet */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <Globe className="w-3.5 h-3.5 text-zinc-500" />
              <span>Language</span>
            </div>
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as NoticeLocale)}
              className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]/40 cursor-pointer"
            >
              {locales.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>

          {/* 5 Short Informational Sections */}
          <div className="space-y-3.5 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
            {notice.plainSummary.items.map((item, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-zinc-50/70 dark:bg-zinc-900/40 border border-zinc-200/70 dark:border-zinc-800/80 space-y-1"
              >
                <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <span className="text-[#FF5A1F] font-bold">{idx + 1}.</span>
                  <span>{item.heading}</span>
                </h4>
                <p className="text-zinc-500 dark:text-zinc-400 text-[11px] leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-6 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-4 mt-6">
          <Link
            href="/privacy"
            target="_blank"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#FF5A1F] hover:underline"
          >
            <span>Read full Privacy Notice</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 transition-opacity"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
