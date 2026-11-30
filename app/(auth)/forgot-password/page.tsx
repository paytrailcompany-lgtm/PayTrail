'use client';

import * as React from 'react';
import Link from 'next/link';
import { useActionState, Suspense } from 'react';
import { requestPasswordResetAction } from '../actions';
import { AuthLayout } from '@/components/auth/auth-layout';
import { AuthMascot } from '@/components/auth/auth-mascot';
import { getAuthStrings } from '@/lib/i18n/auth';
import type { Locale } from '@/lib/i18n/types';
import { ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, Loader2, Mail, ShieldCheck } from 'lucide-react';

function ForgotPasswordForm() {
  const [locale, setLocale] = React.useState<Locale>('en');
  const [state, formAction, isPending] = useActionState(requestPasswordResetAction, null);
  const t = getAuthStrings(locale);

  const leftPanel = (
    <div className="flex flex-col gap-5 animate-auth-slide-in">
      <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-[#FF5A1F]/15 text-[var(--auth-orange-text)] text-xs font-semibold">
        <ShieldCheck className="size-3.5" aria-hidden="true" />
        <span>PayTrail</span>
      </div>
      <div className="space-y-2.5">
        <h2 className="font-display text-[36px] xl:text-[42px] font-bold leading-[1.08] tracking-[-0.03em] text-zinc-950 dark:text-zinc-50">
          {state?.success ? t.forgotPassword.leftSentHeadline : t.forgotPassword.leftHeadline}
        </h2>
        <p className="text-[16px] xl:text-[17px] leading-[1.5] text-zinc-600 dark:text-zinc-300 max-w-[480px]">
          {state?.success ? t.forgotPassword.leftSentSubline : t.forgotPassword.leftSubline}
        </p>
      </div>
      <AuthMascot pose="forgot-password" />
    </div>
  );

  return (
    <AuthLayout
      headerAction="login"
      headerActionLabel={t.header.logIn}
      currentLocale={locale}
      onLocaleChange={setLocale}
      leftPanel={leftPanel}
      cardAriaLabel="Reset your password"
    >
      <div className="mb-5 space-y-1">
        <h1 className="font-display text-[32px] font-bold leading-[1.15] tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
          {t.forgotPassword.title}
        </h1>
        <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
          {t.forgotPassword.subtitle}
        </p>
      </div>

      {state?.error && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-4 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-[13px] font-medium flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">{state.error}</p>
        </div>
      )}

      {state?.success ? (
        <div
          role="status"
          aria-live="polite"
          className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-950 dark:text-emerald-200 space-y-2 animate-auth-fade-up"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-bold">{t.forgotPassword.sentTitle}</h2>
          </div>
          <p className="text-[13px] text-emerald-900 dark:text-emerald-300 leading-relaxed">
            {t.forgotPassword.sentBody}
          </p>
        </div>
      ) : (
        <form action={formAction} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
            >
              {t.forgotPassword.emailLabel}
            </label>
            <div className="relative flex items-center">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600 dark:text-zinc-400 pointer-events-none flex items-center justify-center">
                <Mail className="size-4.5" aria-hidden="true" />
              </div>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder={t.forgotPassword.emailPlaceholder}
                aria-invalid={Boolean(state?.fieldErrors?.email)}
                aria-describedby={state?.fieldErrors?.email ? 'email-error' : undefined}
                className="w-full h-14 pl-11 pr-4 rounded-full border border-[var(--auth-input-border)] bg-[var(--auth-input-bg)] text-base text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F] focus:border-[#FF5A1F] transition-all shadow-2xs"
              />
            </div>
            {state?.fieldErrors?.email && (
              <p id="email-error" role="alert" className="text-[13px] text-red-700 dark:text-red-400 pl-3">
                {state.fieldErrors.email[0]}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full h-14 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#FF7A30] text-[#0A0A0A] font-bold text-base shadow-[0_12px_28px_-8px_rgba(255,90,31,0.45)] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-8px_rgba(255,90,31,0.55)] active:translate-y-0 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] dark:focus-visible:ring-white focus-visible:ring-offset-2"
          >
            {isPending ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-[#0A0A0A]" aria-hidden="true" />
                <span>{t.forgotPassword.submittingButton}</span>
              </>
            ) : (
              <>
                <span>{t.forgotPassword.submitButton}</span>
                <ArrowRight className="w-4.5 h-4.5 stroke-[2.5]" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      )}

      <div className="mt-5 pt-4 border-t border-[var(--auth-card-border)] text-center text-sm">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-[var(--auth-orange-text)] hover:underline underline-offset-4"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{t.forgotPassword.backToLogin}</span>
        </Link>
      </div>
    </AuthLayout>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--auth-bg-base)]" />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
