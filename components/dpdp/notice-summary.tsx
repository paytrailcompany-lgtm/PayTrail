'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  ChevronDown,
  Globe,
  Lock,
  Clock,
  UserCheck,
  Building,
  Mail,
  AlertTriangle,
} from 'lucide-react';
import { getPrivacyNotice, getAllNoticeLocales } from '@/lib/dpdp/notices/registry';
import type { NoticeLocale } from '@/lib/dpdp/types';

interface NoticeSummaryProps {
  initialLocale?: NoticeLocale;
  className?: string;
}

export function PlainNoticeSummary({ initialLocale = 'en', className = '' }: NoticeSummaryProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [locale, setLocale] = React.useState<NoticeLocale>(initialLocale);
  const locales = getAllNoticeLocales();
  const notice = getPrivacyNotice(locale);

  return (
    <div
      className={`rounded-xl border-2 border-brand/30 bg-card p-3.5 text-xs text-foreground transition-all shadow-xs ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex items-center gap-2 text-left font-bold text-foreground hover:text-brand transition-colors flex-1"
          aria-expanded={isOpen}
        >
          <div className="p-1 rounded-md bg-brand-tint text-brand-dark shrink-0">
            <ShieldCheck className="size-4" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-semibold tracking-tight">
              {notice.plainSummary.title}
            </p>
            <p className="text-[11px] font-normal text-muted-foreground line-clamp-1">
              What data we collect, why, and how your privacy is protected under DPDP Act 2023.
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {/* Language Selector */}
          <div className="flex items-center gap-1 bg-secondary/50 rounded-lg p-0.5 border border-border">
            <Globe className="size-3 text-muted-foreground ml-1.5" />
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as NoticeLocale)}
              className="bg-transparent text-[11px] font-medium text-foreground py-0.5 pr-1.5 pl-0.5 focus:outline-hidden cursor-pointer"
              aria-label="Select Notice Language"
            >
              {locales.map((l) => (
                <option key={l.code} value={l.code} className="bg-popover text-popover-foreground">
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="p-1 rounded-md hover:bg-secondary text-muted-foreground transition-transform"
            aria-label={isOpen ? 'Collapse notice summary' : 'Expand notice summary'}
          >
            <ChevronDown
              className={`size-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="mt-3 pt-3 border-t border-border space-y-3 animate-in fade-in-50 duration-150">
          {notice.requiresReview && notice.reviewBannerText && (
            <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-1.5">
              <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
              <span>{notice.reviewBannerText}</span>
            </div>
          )}

          <p className="text-xs text-muted-foreground leading-relaxed">
            {notice.plainSummary.description}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {notice.plainSummary.items.map((item, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-lg border border-border/80 bg-secondary/30 space-y-1"
              >
                <div className="flex items-center gap-1.5 font-semibold text-foreground text-xs">
                  {idx === 0 && <UserCheck className="size-3.5 text-brand shrink-0" />}
                  {idx === 1 && <Building className="size-3.5 text-blue-500 shrink-0" />}
                  {idx === 2 && <Lock className="size-3.5 text-emerald-500 shrink-0" />}
                  {idx === 3 && <Clock className="size-3.5 text-amber-500 shrink-0" />}
                  {idx === 4 && <ShieldCheck className="size-3.5 text-purple-500 shrink-0" />}
                  {idx === 5 && <Mail className="size-3.5 text-red-500 shrink-0" />}
                  <span>{item.heading}</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/60">
            <span>
              Version {notice.version} &bull; Effective {notice.effectiveDate}
            </span>
            <Link
              href="/privacy"
              target="_blank"
              className="font-semibold text-foreground underline hover:text-brand"
            >
              Read Full Privacy Policy &rarr;
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
