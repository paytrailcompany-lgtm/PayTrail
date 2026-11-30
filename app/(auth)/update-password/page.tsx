'use client';

import * as React from 'react';
import Link from 'next/link';
import { useActionState, Suspense } from 'react';
import { updatePasswordAction } from '../actions';
import { AuthLayout } from '@/components/auth/auth-layout';
import { AuthMascot } from '@/components/auth/auth-mascot';
import { PasswordField } from '@/components/auth/password-field';
import { getAuthStrings } from '@/lib/i18n/auth';
import type { Locale } from '@/lib/i18n/types';
import { ArrowRight, AlertCircle, Loader2, Lock, KeyRound } from 'lucide-react';

function UpdatePasswordForm() {
  const [locale, setLocale] = React.useState<Locale>('en');
  const [state, formAction, isPending] = useActionState(updatePasswordAction, null);
  const t = getAuthStrings(locale);

  const leftPanel = (
    <div className="flex flex-col gap-5 animate-auth-slide-in">
      <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-[#FF5A1F]/15 text-[var(--auth-orange-text)] text-xs font-semibold">
        <KeyRound className="size-3.5" aria-hidden="true" />
        <span>PayTrail</span>
      </div>
      <div className="space-y-2.5">
        <h2 className="font-display text-[36px] xl:text-[42px] font-bold leading-[1.08] tracking-[-0.03em] text-zinc-950 dark:text-zinc-50">
          {t.updatePassword.leftHeadline}
        </h2>
        <p className="text-[16px] xl:text-[17px] leading-[1.5] text-zinc-600 dark:text-zinc-300 max-w-[480px]">
          {t.updatePassword.leftSubline}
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
      cardAriaLabel="Set a new password"
    >
      <div className="mb-5 space-y-1">
        <h1 className="font-display text-[32px] font-bold leading-[1.15] tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
          {t.updatePassword.title}
        </h1>
        <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
          {t.updatePassword.subtitle}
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

      <form action={formAction} className="space-y-4">
        <PasswordField
          id="password"
          name="password"
          label={t.updatePassword.newPasswordLabel}
          variant="pill"
          icon={<Lock className="size-4.5" aria-hidden="true" />}
          autoComplete="new-password"
          required
          placeholder={t.updatePassword.newPasswordPlaceholder}
          error={state?.fieldErrors?.password?.[0]}
          showChecklist={true}
          inputClassName="bg-[var(--auth-input-bg)]"
        />

        <PasswordField
          id="confirmPassword"
          name="confirmPassword"
          label={t.updatePassword.confirmPasswordLabel}
          variant="pill"
          icon={<Lock className="size-4.5" aria-hidden="true" />}
          autoComplete="new-password"
          required
          placeholder={t.updatePassword.confirmPasswordPlaceholder}
          error={state?.fieldErrors?.confirmPassword?.[0]}
          showChecklist={false}
          inputClassName="bg-[var(--auth-input-bg)]"
        />

        <button
          type="submit"
          disabled={isPending}
          className="w-full h-14 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#FF7A30] text-[#0A0A0A] font-bold text-base shadow-[0_12px_28px_-8px_rgba(255,90,31,0.45)] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-8px_rgba(255,90,31,0.55)] active:translate-y-0 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] dark:focus-visible:ring-white focus-visible:ring-offset-2"
        >
          {isPending ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin text-[#0A0A0A]" aria-hidden="true" />
              <span>{t.updatePassword.submittingButton}</span>
            </>
          ) : (
            <>
              <span>{t.updatePassword.submitButton}</span>
              <ArrowRight className="w-4.5 h-4.5 stroke-[2.5]" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="mt-5 pt-4 border-t border-[var(--auth-card-border)] text-center text-sm">
        <Link
          href="/login"
          className="font-semibold text-[var(--auth-orange-text)] hover:underline underline-offset-4"
        >
          {t.updatePassword.backToLogin}
        </Link>
      </div>
    </AuthLayout>
  );
}

export default function UpdatePasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--auth-bg-base)]" />}>
      <UpdatePasswordForm />
    </Suspense>
  );
}
