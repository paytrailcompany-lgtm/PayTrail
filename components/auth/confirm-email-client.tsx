'use client';

import * as React from 'react';
import Link from 'next/link';
import { AuthLayout } from '@/components/auth/auth-layout';
import { AuthMascot } from '@/components/auth/auth-mascot';
import { getAuthStrings } from '@/lib/i18n/auth';
import type { Locale } from '@/lib/i18n/types';
import { MailCheck, ArrowRight, ShieldCheck } from 'lucide-react';

export function ConfirmEmailClient() {
  const [locale, setLocale] = React.useState<Locale>('en');
  const t = getAuthStrings(locale);

  const leftPanel = (
    <div className="flex flex-col gap-5 animate-auth-slide-in">
      <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-[#FF5A1F]/15 text-[var(--auth-orange-text)] text-xs font-semibold">
        <MailCheck className="size-3.5" aria-hidden="true" />
        <span>PayTrail</span>
      </div>
      <div className="space-y-2.5">
        <h2 className="font-display text-[36px] xl:text-[42px] font-bold leading-[1.08] tracking-[-0.03em] text-zinc-950 dark:text-zinc-50">
          {t.confirmEmail.leftHeadline}
        </h2>
        <p className="text-[16px] xl:text-[17px] leading-[1.5] text-zinc-600 dark:text-zinc-300 max-w-[480px]">
          {t.confirmEmail.leftSubline}
        </p>
      </div>
      <AuthMascot pose="neutral" />
    </div>
  );

  return (
    <AuthLayout
      headerAction="login"
      headerActionLabel={t.header.logIn}
      currentLocale={locale}
      onLocaleChange={setLocale}
      leftPanel={leftPanel}
      cardAriaLabel="Verify your email"
    >
      <div className="space-y-5">
        <div className="size-12 rounded-2xl bg-[#FF5A1F]/15 text-[var(--auth-orange-text)] flex items-center justify-center">
          <MailCheck className="size-6" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display text-[32px] font-bold leading-[1.15] tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
            {t.confirmEmail.title}
          </h1>
          <p className="text-[15px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {t.confirmEmail.subtitle}
          </p>
        </div>

        <div className="rounded-2xl bg-[var(--auth-input-bg)] border border-[var(--auth-card-border)] p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <ShieldCheck className="size-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{t.confirmEmail.securityNoteTitle}</span>
          </div>
          <p className="text-[13px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {t.confirmEmail.securityNoteBody}
          </p>
        </div>

        <Link
          href="/dashboard"
          className="w-full h-14 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#FF7A30] text-[#0A0A0A] font-bold text-base shadow-[0_12px_28px_-8px_rgba(255,90,31,0.45)] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-8px_rgba(255,90,31,0.55)] active:translate-y-0 transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] dark:focus-visible:ring-white focus-visible:ring-offset-2"
        >
          <span>{t.confirmEmail.primaryButton}</span>
          <ArrowRight className="size-4.5 stroke-[2.5]" aria-hidden="true" />
        </Link>

        <div className="pt-2 border-t border-[var(--auth-card-border)] text-center text-sm">
          <Link
            href="/login"
            className="font-semibold text-[var(--auth-orange-text)] hover:underline underline-offset-4"
          >
            {t.confirmEmail.secondaryLink}
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
