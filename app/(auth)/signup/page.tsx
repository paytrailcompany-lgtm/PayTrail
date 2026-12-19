'use client';

import * as React from 'react';
import Link from 'next/link';
import { useActionState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { signupAction } from '../actions';
import { AuthLayout } from '@/components/auth/auth-layout';
import { AuthProductPreview } from '@/components/auth/auth-product-preview';
import { GoogleSignInButton, startGoogleOAuth } from '@/components/auth/google-button';
import { DataNoticeSheet } from '@/components/auth/data-notice-sheet';
import { GoogleConsentModal } from '@/components/auth/google-consent-modal';
import { PasswordField } from '@/components/auth/password-field';
import { PRICING_PLANS, normalizePlanId, calculateSubscriptionPrice } from '@/lib/plans';
import { getAuthStrings } from '@/lib/i18n/auth';
import type { Locale } from '@/lib/i18n/types';
import {
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Loader2,
  ArrowRight,
  ChevronDown,
  User,
  Mail,
  Lock,
} from 'lucide-react';

function SignupForm() {
  const [locale, setLocale] = React.useState<Locale>('en');
  const [state, formAction, isPending] = useActionState(signupAction, null);
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirectTo') || '';
  let rawPlan = searchParams.get('plan') || '';
  let rawBilling = searchParams.get('billing') || '';
  if (!rawPlan && redirectTo.startsWith('/checkout')) {
    try {
      const parsed = new URL(redirectTo, 'https://paytrail.online');
      rawPlan = parsed.searchParams.get('plan') || '';
      rawBilling = parsed.searchParams.get('billing') || '';
    } catch {
      // ignore malformed redirectTo
    }
  }
  const planId = normalizePlanId(rawPlan || 'free');
  const billing = rawBilling === 'yearly' ? 'yearly' : 'monthly';
  const planInfo = PRICING_PLANS[planId];
  const priceBreakdown = planId !== 'free' ? calculateSubscriptionPrice(planId, billing) : null;
  const loginQuery = new URLSearchParams();
  if (planId !== 'free') {
    loginQuery.set('redirectTo', `/checkout?plan=${planId}&billing=${billing}`);
  } else if (redirectTo) {
    loginQuery.set('redirectTo', redirectTo);
  }
  const loginHref = loginQuery.toString() ? `/login?${loginQuery.toString()}` : '/login';
  const t = getAuthStrings(locale);

  // Consent states
  const [isAdultChecked, setIsAdultChecked] = React.useState(false);
  const [termsChecked, setTermsChecked] = React.useState(false);
  const [clientConsentError, setClientConsentError] = React.useState<string | null>(null);

  // Modals and Drawers
  const [isNoticeOpen, setIsNoticeOpen] = React.useState(false);
  const [isGoogleModalOpen, setIsGoogleModalOpen] = React.useState(false);

  // Refs for focusing unchecked boxes
  const adultCheckboxRef = React.useRef<HTMLInputElement>(null);
  const termsCheckboxRef = React.useRef<HTMLInputElement>(null);

  const isPlaceholderConfig =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    setClientConsentError(null);
    if (!isAdultChecked) {
      e.preventDefault();
      setClientConsentError('Please confirm that you are 18 years of age or older.');
      adultCheckboxRef.current?.focus();
      return;
    }
    if (!termsChecked) {
      e.preventDefault();
      setClientConsentError('Please accept the Terms of Service and Privacy Notice to proceed.');
      termsCheckboxRef.current?.focus();
      return;
    }
  };

  const handleBeforeGoogleSignIn = (): boolean => {
    if (isAdultChecked && termsChecked) {
      return true;
    }
    setIsGoogleModalOpen(true);
    return false;
  };

  const handleGoogleModalConfirm = async () => {
    setIsAdultChecked(true);
    setTermsChecked(true);
    setIsGoogleModalOpen(false);
    await startGoogleOAuth();
  };

  const mobileBanner = (
    <div className="text-center space-y-1 px-2">
      <p className="font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
        {t.brandPanel.headline}
      </p>
      <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
        {t.brandPanel.quietFooter}
      </p>
    </div>
  );

  return (
    <>
      <AuthLayout
        headerAction="login"
        headerActionHref={loginHref}
        headerActionLabel={t.header.logIn}
        currentLocale={locale}
        onLocaleChange={setLocale}
        leftPanel={<AuthProductPreview strings={t.brandPanel} mascotPose="signup" />}
        mobileBanner={mobileBanner}
        cardAriaLabel="Create your PayTrail account"
      >
        {/* Header & Subtitle */}
        <div className="mb-4 space-y-1">
          {planId !== 'free' && priceBreakdown && (
            <div className="rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/10 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 mb-2 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--auth-orange-text)]">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Selected: <strong>{planInfo.name}</strong> ({billing === 'yearly' ? 'Yearly' : 'Monthly'})
                </span>
                <Link href="/#pricing" className="underline text-xs font-medium hover:opacity-80 shrink-0">
                  Change
                </Link>
              </div>
              <p className="text-[11px] font-mono text-zinc-700 dark:text-zinc-300">
                ₹{priceBreakdown.basePriceINR.toLocaleString('en-IN')} + {priceBreakdown.gstRatePercent}% GST = ₹{priceBreakdown.totalAmountINR.toLocaleString('en-IN')} total/{priceBreakdown.renewalCycleLabel} &bull; Checkout after signup
              </p>
            </div>
          )}
          <h1 className="font-display text-[28px] sm:text-[32px] font-bold leading-[1.15] tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
            {t.signup.title}
          </h1>
          <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
            {t.signup.subtitle}
          </p>
        </div>

        {state?.success ? (
          <div
            role="status"
            aria-live="polite"
            className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-950 dark:text-emerald-200 space-y-2 animate-auth-fade-up"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-bold">{t.signup.successTitle}</h2>
            </div>
            <p className="text-[13px] text-emerald-900 dark:text-emerald-300 leading-relaxed">
              {t.signup.successBody}
            </p>
          </div>
        ) : (
          <>
            {isPlaceholderConfig && (
              <div className="mb-3 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-[13px] leading-relaxed">
                <strong>Configuration Notice:</strong> Supabase keys are currently placeholders in{' '}
                <code className="font-mono text-xs bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded">
                  .env.local
                </code>
                .
              </div>
            )}

            {state?.error && (
              <div
                role="alert"
                aria-live="assertive"
                className="mb-3 p-3 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-[13px] font-medium flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">{state.error}</p>
              </div>
            )}

            {clientConsentError && (
              <div
                role="alert"
                aria-live="assertive"
                className="mb-3 p-3 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-[13px] font-medium flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">{clientConsentError}</p>
              </div>
            )}

            {/* Continue with Google */}
            <GoogleSignInButton
              mode="signup"
              label={t.signup.googleButton}
              onBeforeSignIn={handleBeforeGoogleSignIn}
              className="w-full h-12 rounded-full border border-[var(--auth-input-border)] bg-[var(--auth-input-bg)] hover:bg-zinc-50 dark:hover:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 font-semibold text-[15px] shadow-2xs transition-all flex items-center justify-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A1F]"
            />

            {/* Divider */}
            <div className="relative flex items-center justify-center my-3.5" aria-hidden="true">
              <div className="w-full border-t border-[var(--auth-card-border)]" />
              <span className="px-3 text-[13px] font-medium text-zinc-600 dark:text-zinc-400 shrink-0">
                {t.signup.dividerOr}
              </span>
              <div className="w-full border-t border-[var(--auth-card-border)]" />
            </div>

            {/* Signup Form */}
            <form action={formAction} onSubmit={handleFormSubmit} className="space-y-3">
              <input type="hidden" name="plan" value={planId} />
              <input type="hidden" name="billing" value={billing} />

              {/* Full Name */}
              <div className="space-y-1">
                <label
                  htmlFor="fullName"
                  className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
                >
                  {t.signup.fullNameLabel}
                </label>
                <div className="relative flex items-center">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600 dark:text-zinc-400 pointer-events-none flex items-center justify-center">
                    <User className="size-4.5" aria-hidden="true" />
                  </div>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    placeholder={t.signup.fullNamePlaceholder}
                    aria-invalid={Boolean(state?.fieldErrors?.fullName)}
                    aria-describedby={state?.fieldErrors?.fullName ? 'fullName-error' : undefined}
                    className="w-full h-12 pl-11 pr-4 rounded-full border border-[var(--auth-input-border)] bg-[var(--auth-input-bg)] text-base text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F] focus:border-[#FF5A1F] transition-all shadow-2xs"
                  />
                </div>
                {state?.fieldErrors?.fullName && (
                  <p id="fullName-error" role="alert" className="text-[13px] text-red-700 dark:text-red-400 pl-3">
                    {state.fieldErrors.fullName[0]}
                  </p>
                )}
              </div>

              {/* Email Address */}
              <div className="space-y-1">
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
                >
                  {t.signup.emailLabel}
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
                    placeholder={t.signup.emailPlaceholder}
                    aria-invalid={Boolean(state?.fieldErrors?.email)}
                    aria-describedby={state?.fieldErrors?.email ? 'email-error' : undefined}
                    className="w-full h-12 pl-11 pr-4 rounded-full border border-[var(--auth-input-border)] bg-[var(--auth-input-bg)] text-base text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F] focus:border-[#FF5A1F] transition-all shadow-2xs"
                  />
                </div>
                {state?.fieldErrors?.email && (
                  <p id="email-error" role="alert" className="text-[13px] text-red-700 dark:text-red-400 pl-3">
                    {state.fieldErrors.email[0]}
                  </p>
                )}
              </div>

              {/* Password */}
              <PasswordField
                id="password"
                name="password"
                label={t.signup.passwordLabel}
                variant="pill"
                icon={<Lock className="size-4.5" aria-hidden="true" />}
                autoComplete="new-password"
                required
                placeholder={t.signup.passwordPlaceholder}
                error={state?.fieldErrors?.password?.[0]}
                showChecklist={true}
                inputClassName="bg-[var(--auth-input-bg)] !h-12"
              />

              {/* Mandatory Confirmations */}
              <div className="space-y-2 pt-2 pb-0.5 border-t border-[var(--auth-card-border)]">
                <div className="space-y-1">
                  <label
                    htmlFor="isAdult"
                    className="flex items-start gap-2.5 cursor-pointer text-[13px] text-zinc-800 dark:text-zinc-200 select-none"
                  >
                    <input
                      ref={adultCheckboxRef}
                      id="isAdult"
                      name="isAdult"
                      type="checkbox"
                      checked={isAdultChecked}
                      onChange={(e) => {
                        setIsAdultChecked(e.target.checked);
                        if (clientConsentError) setClientConsentError(null);
                      }}
                      className="mt-0.5 w-4 h-4 rounded border border-zinc-400 dark:border-zinc-600 text-[#FF5A1F] focus:ring-[#FF5A1F] accent-[#FF5A1F] cursor-pointer shrink-0"
                    />
                    <span className="leading-snug">{t.signup.adultLabel}</span>
                  </label>
                  {state?.fieldErrors?.isAdult && (
                    <p className="text-[13px] text-red-700 dark:text-red-400 pl-6">
                      {state.fieldErrors.isAdult[0]}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="acceptTermsAndPrivacy"
                    className="flex items-start gap-2.5 cursor-pointer text-[13px] text-zinc-800 dark:text-zinc-200 select-none"
                  >
                    <input
                      ref={termsCheckboxRef}
                      id="acceptTermsAndPrivacy"
                      name="acceptTermsAndPrivacy"
                      type="checkbox"
                      checked={termsChecked}
                      onChange={(e) => {
                        setTermsChecked(e.target.checked);
                        if (clientConsentError) setClientConsentError(null);
                      }}
                      className="mt-0.5 w-4 h-4 rounded border border-zinc-400 dark:border-zinc-600 text-[#FF5A1F] focus:ring-[#FF5A1F] accent-[#FF5A1F] cursor-pointer shrink-0"
                    />
                    <span className="leading-snug">
                      {t.signup.termsPrefix}{' '}
                      <Link
                        href="/terms"
                        target="_blank"
                        className="font-semibold text-[var(--auth-orange-text)] underline underline-offset-2"
                      >
                        {t.signup.termsLink}
                      </Link>{' '}
                      {t.signup.termsMiddle}{' '}
                      <Link
                        href="/privacy"
                        target="_blank"
                        className="font-semibold text-[var(--auth-orange-text)] underline underline-offset-2"
                      >
                        {t.signup.privacyLink}
                      </Link>
                      .
                    </span>
                  </label>
                  {state?.fieldErrors?.acceptTermsAndPrivacy && (
                    <p className="text-[13px] text-red-700 dark:text-red-400 pl-6">
                      {state.fieldErrors.acceptTermsAndPrivacy[0]}
                    </p>
                  )}
                </div>

                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => setIsNoticeOpen(true)}
                    className="text-[13px] font-semibold text-[var(--auth-orange-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A1F] rounded cursor-pointer"
                  >
                    {t.signup.dataNoticeTrigger}
                  </button>
                </div>

                {/* Collapsible Optional Preferences */}
                <details className="group rounded-2xl border border-[var(--auth-card-border)] p-2.5 text-[13px] bg-[var(--auth-input-bg)]/60">
                  <summary className="flex items-center justify-between cursor-pointer font-medium text-zinc-700 dark:text-zinc-300 select-none list-none">
                    <span>{t.signup.optionalHeading}</span>
                    <ChevronDown className="w-4 h-4 transition-transform duration-200 group-open:rotate-180 text-zinc-600 dark:text-zinc-400" aria-hidden="true" />
                  </summary>
                  <div className="pt-2.5 space-y-2 border-t border-[var(--auth-card-border)] mt-2">
                    <label
                      htmlFor="optInWhatsApp"
                      className="flex items-start gap-2.5 cursor-pointer text-zinc-700 dark:text-zinc-300 select-none"
                    >
                      <input
                        id="optInWhatsApp"
                        name="optInWhatsApp"
                        type="checkbox"
                        className="mt-0.5 w-4 h-4 rounded border border-zinc-400 dark:border-zinc-600 text-[#FF5A1F] focus:ring-[#FF5A1F] accent-[#FF5A1F] cursor-pointer shrink-0"
                      />
                      <span className="leading-snug">{t.signup.whatsappOptIn}</span>
                    </label>

                    <label
                      htmlFor="optInMarketing"
                      className="flex items-start gap-2.5 cursor-pointer text-zinc-700 dark:text-zinc-300 select-none"
                    >
                      <input
                        id="optInMarketing"
                        name="optInMarketing"
                        type="checkbox"
                        className="mt-0.5 w-4 h-4 rounded border border-zinc-400 dark:border-zinc-600 text-[#FF5A1F] focus:ring-[#FF5A1F] accent-[#FF5A1F] cursor-pointer shrink-0"
                      />
                      <span className="leading-snug">{t.signup.marketingOptIn}</span>
                    </label>

                    <p className="text-[12px] text-zinc-600 dark:text-zinc-400 pt-0.5">
                      {t.signup.optionalNote}
                    </p>
                  </div>
                </details>
              </div>

              {/* Primary Submit Button */}
              <button
                type="submit"
                disabled={isPending}
                className="w-full h-14 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#FF7A30] text-[#0A0A0A] font-bold text-base shadow-[0_12px_28px_-8px_rgba(255,90,31,0.45)] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-8px_rgba(255,90,31,0.55)] active:translate-y-0 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] dark:focus-visible:ring-white focus-visible:ring-offset-2"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-[#0A0A0A]" aria-hidden="true" />
                    <span>{t.signup.submittingButton}</span>
                  </>
                ) : (
                  <>
                    <span>
                      {planId === 'free' ? t.signup.submitFree : `Get started with ${planInfo.name}`}
                    </span>
                    <ArrowRight className="w-4.5 h-4.5 stroke-[2.5]" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </>
        )}

        {/* Bottom Navigation */}
        <p className="mt-4 pt-3 border-t border-[var(--auth-card-border)] text-center text-sm text-zinc-600 dark:text-zinc-400">
          {t.signup.alreadyHaveAccount}{' '}
          <Link
            href={loginHref}
            className="font-semibold text-[var(--auth-orange-text)] hover:underline underline-offset-4"
          >
            {t.signup.logInLink}
          </Link>
        </p>
      </AuthLayout>

      <DataNoticeSheet
        isOpen={isNoticeOpen}
        onClose={() => setIsNoticeOpen(false)}
        initialLocale={locale === 'hi' ? 'hi' : 'en'}
      />

      <GoogleConsentModal
        isOpen={isGoogleModalOpen}
        onClose={() => setIsGoogleModalOpen(false)}
        onConfirm={handleGoogleModalConfirm}
      />
    </>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--auth-bg-base)]" />}>
      <SignupForm />
    </Suspense>
  );
}
