'use client';

import * as React from 'react';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useActionState } from 'react';
import { loginAction } from '../actions';
import { GoogleSignInButton } from '@/components/auth/google-button';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthBrandPanel } from '@/components/auth/auth-brand-panel';
import { PasswordField } from '@/components/auth/password-field';
import { ArrowRight, AlertCircle, Loader2 } from 'lucide-react';

function AuthErrorBanner() {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');

  if (!error) return null;

  let message = 'An unexpected error occurred during sign in. Please try again.';
  if (error === 'rate_limited') {
    message = 'Too many authentication attempts. Please wait a minute before trying again.';
  } else if (error === 'auth_callback_failed' || error === 'oauth_error') {
    message = 'Could not verify your sign-in with Google. Please try again or use your email.';
  } else if (error === 'invalid_callback_params') {
    message = 'Invalid authentication response received. Please try signing in again.';
  } else if (error === 'access_denied') {
    message = 'Sign in was cancelled. Please try again when you are ready.';
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium flex items-start gap-2.5"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <p className="leading-relaxed">{message}</p>
    </div>
  );
}

function LoginForm() {
  const [state, formAction, isPending] = useActionState(loginAction, null);
  const isPlaceholderConfig =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF7F2] dark:bg-[#0A0A0A] text-zinc-900 dark:text-zinc-50 transition-colors">
      {/* Top Bar */}
      <AuthHeader currentAction="signup" />

      {/* Main Container: Split screen on desktop, single column on mobile */}
      <main className="flex-1 flex flex-col lg:flex-row w-full">
        {/* Left Half: Brand panel (Desktop >= 1024px) */}
        <AuthBrandPanel
          headline="Welcome back to your creator desk."
          subhead="Track brand milestones, monitor live receivables, and ensure every deal is settled on time."
        />

        {/* Right Half: Form Container */}
        <section
          aria-label="Account Login Form"
          className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-8 lg:p-12 xl:p-16"
        >
          <div className="w-full max-w-[440px] bg-white dark:bg-[#141414] rounded-2xl border border-[#E5E2DC] dark:border-[#262626] p-6 sm:p-8 shadow-sm space-y-6">
            {/* Header */}
            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-900 dark:text-zinc-50">
                Sign in to PayTrail
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Enter your credentials or continue with Google.
              </p>
            </div>

            {/* Supabase Placeholder Warning */}
            {isPlaceholderConfig && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs leading-relaxed">
                <strong>Configuration Notice:</strong> Supabase keys are currently set to placeholders in <code className="font-mono text-[11px] bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded">.env.local</code>. Connect your Supabase project URL and anon key to enable live creator authentication.
              </div>
            )}

            <Suspense fallback={null}>
              <AuthErrorBanner />
            </Suspense>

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

            {/* 1. Continue with Google */}
            <GoogleSignInButton mode="signin" />

            {/* 2. Divider "or" */}
            <div className="relative flex items-center justify-center my-4" aria-hidden="true">
              <div className="w-full border-t border-[#E5E2DC] dark:border-[#262626]" />
              <span className="absolute px-3 bg-white dark:bg-[#141414] text-xs font-medium text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                or
              </span>
            </div>

            {/* 3. Form */}
            <form action={formAction} className="space-y-4">
              {/* Email */}
              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Email address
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

              {/* Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Password
                  </span>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 underline underline-offset-4"
                  >
                    Forgot password?
                  </Link>
                </div>
                <PasswordField
                  id="password"
                  name="password"
                  label=""
                  autoComplete="current-password"
                  required
                  placeholder="••••••••••••"
                  showChecklist={false}
                  error={state?.fieldErrors?.password?.[0]}
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isPending}
                className="w-full h-12 rounded-xl bg-[#FF5A1F] hover:bg-[#E04810] text-[#0A0A0A] font-bold text-sm tracking-wide transition-all shadow-sm active:scale-[0.99] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#0A0A0A]" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in to account</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </>
                )}
              </button>
            </form>

            {/* Bottom Link */}
            <div className="pt-3 border-t border-[#E5E2DC] dark:border-[#262626] text-center text-xs text-zinc-500 dark:text-zinc-400">
              Don&apos;t have an account?{' '}
              <Link
                href="/signup"
                className="font-semibold text-zinc-900 dark:text-zinc-100 hover:underline"
              >
                Create one now
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#FAF7F2] dark:bg-[#0A0A0A]" />}>
      <LoginForm />
    </Suspense>
  );
}
