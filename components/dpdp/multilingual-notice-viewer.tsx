'use client';

import * as React from 'react';
import { Globe, AlertTriangle, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { getPrivacyNotice, getAllNoticeLocales } from '@/lib/dpdp/notices/registry';
import type { NoticeLocale } from '@/lib/dpdp/types';

export function MultilingualNoticeViewer() {
  const [locale, setLocale] = React.useState<NoticeLocale>('en');
  const locales = getAllNoticeLocales();
  const notice = getPrivacyNotice(locale);

  return (
    <div className="space-y-6 pt-2">
      {/* Language Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-secondary/30">
        <div className="flex items-center gap-2">
          <Globe className="size-4 text-brand shrink-0" />
          <span className="text-xs font-bold text-foreground">
            Notice Language / भाषा का चयन करें:
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {locales.map((loc) => {
            const isActive = locale === loc.code;
            return (
              <button
                key={loc.code}
                type="button"
                onClick={() => setLocale(loc.code)}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  isActive
                    ? 'bg-foreground text-background font-bold shadow-xs'
                    : 'bg-background hover:bg-secondary text-muted-foreground hover:text-foreground border border-border'
                }`}
              >
                {loc.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Review Warning for Translated Drafts */}
      {notice.requiresReview && notice.reviewBannerText && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-[11px] uppercase tracking-wider block">
              Translation Note / अनुवाद सूचना
            </span>
            <span>{notice.reviewBannerText}</span>
          </div>
        </div>
      )}

      {/* Summary Box */}
      <div className="rounded-xl border-2 border-brand/30 bg-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-brand" />
          <h2 className="text-base font-bold font-display text-foreground">
            {notice.plainSummary.title}
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {notice.plainSummary.description}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {notice.plainSummary.items.map((item, idx) => (
            <div
              key={idx}
              className="p-3 rounded-lg border border-border bg-secondary/30 space-y-1"
            >
              <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-brand shrink-0" />
                <span>{item.heading}</span>
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Grievance Redressal Officer Section in Selected Language */}
      <div className="p-4 rounded-xl border border-border bg-secondary/20 space-y-2 text-xs">
        <h3 className="font-bold text-foreground text-sm">
          {notice.grievanceNotice.title}
        </h3>
        <p className="text-muted-foreground">
          {notice.grievanceNotice.description}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
          <div className="p-2 rounded-lg bg-background border border-border">
            <span className="text-muted-foreground block text-[10px]">Officer:</span>
            <span className="font-semibold text-foreground">Grievance Redressal Desk</span>
          </div>
          <div className="p-2 rounded-lg bg-background border border-border">
            <span className="text-muted-foreground block text-[10px]">Email:</span>
            <span className="font-semibold text-foreground">grievance@paytrail.online</span>
          </div>
          <div className="p-2 rounded-lg bg-background border border-border">
            <span className="text-muted-foreground block text-[10px]">Statutory SLA:</span>
            <span className="font-semibold text-foreground">7 Business Days</span>
          </div>
        </div>
      </div>
    </div>
  );
}
