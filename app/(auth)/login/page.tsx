'use client';

import * as React from 'react';
import { Suspense, useActionState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { loginAction } from '../actions';
import { AuthLayout } from '@/components/auth/auth-layout';
import { AuthProductPreview } from '@/components/auth/auth-product-preview';
import { GoogleSignInButton } from '@/components/auth/google-button';
import { PasswordField } from '@/components/auth/password-field';
import { getAuthStrings, type AuthStrings } from '@/lib/i18n/auth';
import { PRICING_PLANS, normalizePlanId } from '@/lib/plans';
import type { Locale } from '@/lib/i18n/types';
import { Mail, Lock, ArrowRight, AlertCircle, Loader2, Check, Sparkles } from 'lucide-react';

function AuthErrorBanner({ strings }: { strings: AuthStrings['login']['errors'] }) {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');

  if (!error) return null;

  let message = strings.unexpected;
  if (error === 'rate_limited') {
    message = strings.rateLimited;
  } else if (error === 'auth_callback_failed' || error === 'oauth_error') {
    message = strings.oauthFailed;
  } else if (error === 'invalid_callback_params') {
    message = strings.invalidCallback;
  } else if (error === 'access_denied') {
    message = strings.accessDenied;
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="mb-4 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-[13px] font-medium flex items-start gap-2.5"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <p className="leading-relaxed">{message}</p>
    </div>
  );
}

function LoginForm() {
  const [locale, setLocale] = React.useState<Locale>('en');
  const [state, formAction, isPending] = useActionState(loginAction, null);
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirectTo') || '';
  const t = getAuthStrings(locale);

  // Extract plan intent from either direct params or checkout redirectTo URL
  let intendedPlanParam = searchParams.get('plan') || '';
  let intendedBillingParam = searchParams.get('billing') || '';
  if (!intendedPlanParam && redirectTo.startsWith('/checkout')) {
    try {
      const parsed = new URL(redirectTo, 'https://paytrail.online');
      intendedPlanParam = parsed.searchParams.get('plan') || '';
      intendedBillingParam = parsed.searchParams.get('billing') || '';
    } catch {
      // ignore malformed redirectTo
    }
  }
  const intendedPlanId = intendedPlanParam ? normalizePlanId(intendedPlanParam) : 'free';
  const intendedBilling = intendedBillingParam === 'yearly' ? 'yearly' : 'monthly';
  const intendedPlanInfo = PRICING_PLANS[intendedPlanId];

  const signupQuery = new URLSearchParams();
  if (intendedPlanId !== 'free') {
    signupQuery.set('plan', intendedPlanId);
    signupQuery.set('billing', intendedBilling);
  }
  if (redirectTo) {
    signupQuery.set('redirectTo', redirectTo);
  }
  const signupHref = signupQuery.toString() ? `/signup?${signupQuery.toString()}` : '/signup';

  const isPlaceholderConfig =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

  const mobileBanner = (
    <div className="space-y-3 px-1">
      <div className="text-center space-y-1">
        <p className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          {t.brandPanel.headline}
        </p>
        <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
          {t.brandPanel.quietFooter}
        </p>
      </div>

      {/* Tablet-only compact example card (768px-1023px) */}
      <div className="hidden md:flex lg:hidden items-center justify-between gap-3 rounded-2xl bg-[var(--auth-preview-bg)] border border-[var(--auth-preview-border)] px-4 py-3 shadow-xs">
        <div className="text-[12px] text-zinc-700 dark:text-zinc-300">
          <span className="font-semibold text-[var(--auth-orange-text)] mr-2">{t.brandPanel.exampleDataLabel}:</span>
          <span>{t.brandPanel.dealCardTitle} • ₹45,000</span>
        </div>
        <span className="shrink-0 text-[11px] font-bold tracking-wider px-2 py-0.5 rounded-md border border-[var(--auth-orange-text)] text-[var(--auth-orange-text)] bg-[#FF5A1F]/10">
          {t.brandPanel.paidStamp}
        </span>
      </div>
    </div>
  );

  return (
    <AuthLayout
      headerAction="signup"
      headerActionHref={signupHref}
      headerActionLabel={t.header.createAccount}
      currentLocale={locale}
      onLocaleChange={setLocale}
      leftPanel={<AuthProductPreview strings={t.brandPanel} />}
      mobileBanner={mobileBanner}
      cardAriaLabel="Log in to PayTrail"
    >
      {/* Heading & Subtitle */}
      <div className="mb-5 space-y-1 animate-auth-fade-up" style={{ animationDelay: '40ms' }}>
        {intendedPlanId !== 'free' && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF5A1F]/15 text-[var(--auth-orange-text)] text-xs font-semibold mb-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Selected: <strong>{intendedPlanInfo.name}</strong> (
              {intendedBilling === 'yearly'
                ? `${intendedPlanInfo.priceYearlyFormatted}/yr`
                : `${intendedPlanInfo.priceMonthlyFormatted}/mo`}
              )
            </span>
          </div>
        )}
        <h1 className="font-display text-[32px] font-bold leading-[1.15] tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
          {t.login.title}
        </h1>
        <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
          {t.login.subtitle}
        </p>
      </div>

      {/* Supabase Placeholder Notice */}
      {isPlaceholderConfig && (
        <div className="mb-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-[13px] leading-relaxed">
          <strong>Configuration Notice:</strong> Supabase keys are currently placeholders in{' '}
          <code className="font-mono text-xs bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded">
            .env.local
          </code>
          .
        </div>
      )}

      {/* URL Query Error Banner */}
      <Suspense fallback={null}>
        <AuthErrorBanner strings={t.login.errors} />
      </Suspense>

      {/* Server Action Error Alert (Generic, No Account Enumeration) */}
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

      {/* Google OAuth Button */}
      <div className="animate-auth-fade-up" style={{ animationDelay: '90ms' }}>
        <GoogleSignInButton
          mode="signin"
          label={t.login.googleButton}
          className="w-full h-12 rounded-full border border-[var(--auth-input-border)] bg-[var(--auth-input-bg)] hover:bg-zinc-50 dark:hover:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 font-semibold text-[15px] shadow-2xs transition-all flex items-center justify-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A1F]"
        />
      </div>

      {/* Divider */}
      <div className="relative flex items-center justify-center my-4 animate-auth-fade-up" style={{ animationDelay: '130ms' }} aria-hidden="true">
        <div className="w-full border-t border-[var(--auth-card-border)]" />
        <span className="px-3 text-[13px] font-medium text-zinc-600 dark:text-zinc-400 bg-transparent shrink-0">
          {t.login.dividerOr}
        </span>
        <div className="w-full border-t border-[var(--auth-card-border)]" />
      </div>

      {/* Email + Password Form */}
      <form action={formAction} className="space-y-4 animate-auth-fade-up" style={{ animationDelay: '170ms' }}>
        {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo} />}
        {/* Email Address */}
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
          >
            {t.login.emailLabel}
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
              placeholder={t.login.emailPlaceholder}
              aria-invalid={Boolean(state?.fieldErrors?.email)}
              aria-describedby={state?.fieldErrors?.email ? 'email-error' : undefined}
              className="w-full h-14 pl-11 pr-4 rounded-full border border-[var(--auth-input-border)] bg-[var(--auth-input-bg)] text-base text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F] focus:border-[#FF5A1F] transition-all shadow-2xs"
            />
          </div>
          {state?.fieldErrors?.email && (
            <p id="email-error" role="alert" className="text-[13px] font-medium text-red-700 dark:text-red-400 pl-3">
              {state.fieldErrors.email[0]}
            </p>
          )}
        </div>

        {/* Password */}
        <PasswordField
          id="password"
          name="password"
          label={t.login.passwordLabel}
          variant="pill"
          icon={<Lock className="size-4.5" aria-hidden="true" />}
          autoComplete="current-password"
          required
          placeholder={t.login.passwordPlaceholder}
          showChecklist={false}
          inputClassName="bg-[var(--auth-input-bg)]"
          error={state?.fieldErrors?.password?.[0]}
        />

        {/* Forgot Password Row */}
        <div className="flex items-center justify-end text-sm">
          <Link
            href="/forgot-password"
            className="font-semibold text-[var(--auth-orange-text)] hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A1F] rounded"
          >
            {t.login.forgotPassword}
          </Link>
        </div>

        {/* Primary Submit Button (56px pill, #0A0A0A text on orange gradient = 6.35:1 - 7.62:1 WCAG AA) */}
        <button
          type="submit"
          disabled={isPending}
          className="w-full h-14 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#FF7A30] text-[#0A0A0A] font-bold text-base shadow-[0_12px_28px_-8px_rgba(255,90,31,0.45)] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-8px_rgba(255,90,31,0.55)] active:translate-y-0 disabled:opacity-60 disabled:hover:translate-y-0 cursor-pointer flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] dark:focus-visible:ring-white focus-visible:ring-offset-2"
        >
          {isPending ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin text-[#0A0A0A]" aria-hidden="true" />
              <span>{t.login.submittingButton}</span>
            </>
          ) : state?.success ? (
            <>
              <span className="inline-flex items-center justify-center size-5 rounded-md border-2 border-[#0A0A0A] animate-in zoom-in duration-300">
                <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
              </span>
              <span>{t.login.successButton}</span>
            </>
          ) : (
            <>
              <span>{t.login.submitButton}</span>
              <ArrowRight className="w-4.5 h-4.5 stroke-[2.5]" aria-hidden="true" />
            </>
          )}
        </button>

        {/* Truthful Helper Line */}
        <p className="text-[13px] text-zinc-600 dark:text-zinc-400 text-center pt-0.5">
          {t.login.helperProtected}
        </p>
      </form>

      {/* Sign Up Link */}
      <p className="mt-5 text-center text-sm text-zinc-600 dark:text-zinc-400">
        {t.login.newToPayTrail}{' '}
        <Link
          href={signupHref}
          className="font-semibold text-[var(--auth-orange-text)] hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A1F] rounded"
        >
          {intendedPlanId !== 'free'
            ? `Create account for ${intendedPlanInfo.name}`
            : t.login.createFreeAccount}
        </Link>
      </p>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--auth-bg-base)]" />}>
      <LoginForm />
    </Suspense>
  );
}
