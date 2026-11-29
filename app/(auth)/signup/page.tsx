'use client';

import * as React from 'react';
import Link from 'next/link';
import { useActionState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { signupAction } from '../actions';
import { GoogleSignInButton, startGoogleOAuth } from '@/components/auth/google-button';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthBrandPanel } from '@/components/auth/auth-brand-panel';
import { DataNoticeSheet } from '@/components/auth/data-notice-sheet';
import { GoogleConsentModal } from '@/components/auth/google-consent-modal';
import { PasswordField } from '@/components/auth/password-field';
import { PRICING_PLANS, normalizePlanId } from '@/lib/plans';
import {
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Loader2,
  ArrowRight,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';

function SignupForm() {
  const [state, formAction, isPending] = useActionState(signupAction, null);
  const searchParams = useSearchParams();
  const rawPlan = searchParams.get('plan') || 'free';
  const planId = normalizePlanId(rawPlan);
  const billing = searchParams.get('billing') === 'yearly' ? 'yearly' : 'monthly';
  const planInfo = PRICING_PLANS[planId];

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

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF7F2] dark:bg-[#0A0A0A] text-zinc-900 dark:text-zinc-50 transition-colors">
      {/* Top Bar */}
      <AuthHeader currentAction="login" />

      {/* Main Container: Split screen on desktop, single column on mobile */}
      <main className="flex-1 flex flex-col lg:flex-row w-full">
        {/* Left Half: Brand panel (Desktop >= 1024px) */}
        <AuthBrandPanel
          headline="Get paid for every brand deal."
          subhead="Track milestones, generate GST-compliant invoices with direct UPI links, and send automatic payment reminders."
        />

        {/* Right Half: Form Container */}
        <section
          aria-label="Account Registration Form"
          className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 lg:p-12 xl:p-16"
        >
          <div className="w-full max-w-[440px] bg-white dark:bg-[#141414] rounded-2xl border border-[#E5E2DC] dark:border-[#262626] p-6 sm:p-8 shadow-sm space-y-6">
            {/* Header & Subtitle */}
            <div className="space-y-1.5">
              {planId !== 'free' && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FF5A1F]/10 border border-[#FF5A1F]/20 text-[#0A0A0A] dark:text-[#FF5A1F] text-xs font-semibold mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF5A1F]" />
                  <span>
                    Selected: <strong>{planInfo.name}</strong> (
                    {billing === 'yearly'
                      ? `${planInfo.priceYearlyFormatted}/yr`
                      : `${planInfo.priceMonthlyFormatted}/mo`}
                    )
                  </span>
                  <Link href="/#pricing" className="ml-1 underline text-[11px] hover:opacity-80">
                    Change
                  </Link>
                </div>
              )}
              <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-900 dark:text-zinc-50">
                Create your PayTrail account
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Free plan. No card needed.
              </p>
            </div>

            {state?.success ? (
              <div
                role="status"
                aria-live="polite"
                className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-900 dark:text-emerald-200 space-y-2 animate-in fade-in duration-300"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <h2 className="text-sm font-bold">Confirmation link sent</h2>
                </div>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  We sent a verification email to your address. Please check your inbox and click the confirmation link to begin onboarding.
                </p>
              </div>
            ) : (
              <>
                {/* Supabase Placeholder Warning */}
                {isPlaceholderConfig && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs leading-relaxed">
                    <strong>Configuration Notice:</strong> Supabase keys are currently set to placeholders in <code className="font-mono text-[11px] bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded">.env.local</code>. Connect your Supabase project URL and anon key to enable live registration.
                  </div>
                )}

                {/* Server Error Alert */}
                {state?.error && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">{state.error}</p>
                  </div>
                )}

                {/* Client-side Validation Error Alert */}
                {clientConsentError && (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">{clientConsentError}</p>
                  </div>
                )}

                {/* 1. Continue with Google */}
                <GoogleSignInButton
                  mode="signup"
                  label="Continue with Google"
                  onBeforeSignIn={handleBeforeGoogleSignIn}
                />

                {/* 2. Divider "or" */}
                <div className="relative flex items-center justify-center my-4" aria-hidden="true">
                  <div className="w-full border-t border-[#E5E2DC] dark:border-[#262626]" />
                  <span className="absolute px-3 bg-white dark:bg-[#141414] text-xs font-medium text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                    or
                  </span>
                </div>

                {/* 3. Signup Form */}
                <form action={formAction} onSubmit={handleFormSubmit} className="space-y-4">
                  <input type="hidden" name="plan" value={planId} />
                  <input type="hidden" name="billing" value={billing} />

                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="fullName"
                      className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                    >
                      Full name
                    </label>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      required
                      placeholder="e.g. Rohan Sharma"
                      aria-invalid={Boolean(state?.fieldErrors?.fullName)}
                      aria-describedby={state?.fieldErrors?.fullName ? 'fullName-error' : undefined}
                      className="w-full h-12 px-3.5 rounded-xl border border-[#E5E2DC] dark:border-[#262626] focus:ring-2 focus:ring-[#FF5A1F]/30 focus:border-[#FF5A1F] bg-transparent text-base text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none transition-all shadow-2xs"
                    />
                    {state?.fieldErrors?.fullName && (
                      <p id="fullName-error" className="text-xs text-red-600 dark:text-red-400">
                        {state.fieldErrors.fullName[0]}
                      </p>
                    )}
                  </div>

                  {/* Email Address */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="email"
                      className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                    >
                      Email
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="name@example.com"
                      aria-invalid={Boolean(state?.fieldErrors?.email)}
                      aria-describedby={state?.fieldErrors?.email ? 'email-error' : undefined}
                      className="w-full h-12 px-3.5 rounded-xl border border-[#E5E2DC] dark:border-[#262626] focus:ring-2 focus:ring-[#FF5A1F]/30 focus:border-[#FF5A1F] bg-transparent text-base text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none transition-all shadow-2xs"
                    />
                    {state?.fieldErrors?.email && (
                      <p id="email-error" className="text-xs text-red-600 dark:text-red-400">
                        {state.fieldErrors.email[0]}
                      </p>
                    )}
                  </div>

                  {/* Password with live checklist & strength indicator */}
                  <PasswordField
                    id="password"
                    name="password"
                    label="Password"
                    autoComplete="new-password"
                    required
                    placeholder="Create a secure password"
                    error={state?.fieldErrors?.password?.[0]}
                    showChecklist={true}
                  />

                  {/* Mandatory Confirmations */}
                  <div className="space-y-3 pt-2 pb-1 border-t border-[#E5E2DC] dark:border-[#262626]">
                    {/* 18+ Confirmation */}
                    <div className="space-y-1">
                      <label
                        htmlFor="isAdult"
                        className="flex items-start gap-2.5 cursor-pointer text-xs text-zinc-700 dark:text-zinc-300 select-none"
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
                        <span className="leading-snug">I'm 18 or older.</span>
                      </label>
                      {state?.fieldErrors?.isAdult && (
                        <p className="text-xs text-red-600 dark:text-red-400 pl-6">
                          {state.fieldErrors.isAdult[0]}
                        </p>
                      )}
                    </div>

                    {/* Terms & Privacy Notice Acceptance */}
                    <div className="space-y-1">
                      <label
                        htmlFor="acceptTermsAndPrivacy"
                        className="flex items-start gap-2.5 cursor-pointer text-xs text-zinc-700 dark:text-zinc-300 select-none"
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
                          I agree to the{' '}
                          <Link
                            href="/terms"
                            target="_blank"
                            className="font-semibold text-zinc-900 dark:text-zinc-100 underline hover:text-[#FF5A1F]"
                          >
                            Terms of Service
                          </Link>{' '}
                          and have read the{' '}
                          <Link
                            href="/privacy"
                            target="_blank"
                            className="font-semibold text-zinc-900 dark:text-zinc-100 underline hover:text-[#FF5A1F]"
                          >
                            Privacy Notice
                          </Link>
                          .
                        </span>
                      </label>
                      {state?.fieldErrors?.acceptTermsAndPrivacy && (
                        <p className="text-xs text-red-600 dark:text-red-400 pl-6">
                          {state.fieldErrors.acceptTermsAndPrivacy[0]}
                        </p>
                      )}
                    </div>

                    {/* Drawer Side-Sheet Trigger */}
                    <div className="pt-0.5">
                      <button
                        type="button"
                        onClick={() => setIsNoticeOpen(true)}
                        className="text-xs font-medium text-[#FF5A1F] hover:underline focus:outline-none cursor-pointer"
                      >
                        What data we collect and why →
                      </button>
                    </div>

                    {/* Collapsible Optional Preferences */}
                    <details className="group rounded-xl border border-[#E5E2DC] dark:border-[#262626] p-3 text-xs bg-zinc-50/50 dark:bg-zinc-900/30">
                      <summary className="flex items-center justify-between cursor-pointer font-medium text-zinc-600 dark:text-zinc-400 select-none list-none">
                        <span>Optional preferences</span>
                        <ChevronDown className="w-3.5 h-3.5 transition-transform duration-200 group-open:rotate-180 text-zinc-400" />
                      </summary>
                      <div className="pt-3 space-y-2.5 border-t border-[#E5E2DC] dark:border-[#262626] mt-2.5">
                        <label
                          htmlFor="optInWhatsApp"
                          className="flex items-start gap-2.5 cursor-pointer text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 select-none"
                        >
                          <input
                            id="optInWhatsApp"
                            name="optInWhatsApp"
                            type="checkbox"
                            className="mt-0.5 w-4 h-4 rounded border border-zinc-400 dark:border-zinc-600 text-[#FF5A1F] focus:ring-[#FF5A1F] accent-[#FF5A1F] cursor-pointer shrink-0"
                          />
                          <span className="leading-snug">
                            Send me WhatsApp alerts about deal milestones
                          </span>
                        </label>

                        <label
                          htmlFor="optInMarketing"
                          className="flex items-start gap-2.5 cursor-pointer text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 select-none"
                        >
                          <input
                            id="optInMarketing"
                            name="optInMarketing"
                            type="checkbox"
                            className="mt-0.5 w-4 h-4 rounded border border-zinc-400 dark:border-zinc-600 text-[#FF5A1F] focus:ring-[#FF5A1F] accent-[#FF5A1F] cursor-pointer shrink-0"
                          />
                          <span className="leading-snug">Product updates by email</span>
                        </label>

                        <p className="text-[11px] text-zinc-400 dark:text-zinc-500 pt-0.5">
                          Optional — you can change these anytime in account settings.
                        </p>
                      </div>
                    </details>
                  </div>

                  {/* Primary Submit Button */}
                  <button
                    type="submit"
                    disabled={isPending}
                    className="w-full h-12 rounded-xl bg-[#FF5A1F] hover:bg-[#E04810] text-[#0A0A0A] font-bold text-sm tracking-wide transition-all shadow-sm active:scale-[0.99] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#0A0A0A]" />
                        <span>Creating account...</span>
                      </>
                    ) : (
                      <>
                        <span>
                          {planId === 'free' ? 'Create free account' : `Get Started with ${planInfo.name}`}
                        </span>
                        <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                      </>
                    )}
                  </button>
                </form>
              </>
            )}

            {/* Bottom Navigation */}
            <div className="pt-3 border-t border-[#E5E2DC] dark:border-[#262626] text-center text-xs text-zinc-500 dark:text-zinc-400">
              Already have an account?{' '}
              <Link
                href="/login"
                className="font-semibold text-zinc-900 dark:text-zinc-100 hover:underline"
              >
                Log in
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Side-Sheet: Data Notice Summary */}
      <DataNoticeSheet
        isOpen={isNoticeOpen}
        onClose={() => setIsNoticeOpen(false)}
        initialLocale="en"
      />

      {/* Google Consent Interstitial Modal */}
      <GoogleConsentModal
        isOpen={isGoogleModalOpen}
        onClose={() => setIsGoogleModalOpen(false)}
        onConfirm={handleGoogleModalConfirm}
      />
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#FAF7F2] dark:bg-[#0A0A0A]" />}>
      <SignupForm />
    </Suspense>
  );
}
