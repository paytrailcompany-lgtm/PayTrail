'use client';

import * as React from 'react';
import { Suspense, useActionState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { loginAction } from '../actions';
import { GoogleSignInButton } from '@/components/auth/google-button';
import { AuthHeader } from '@/components/auth/auth-header';
import { PasswordField } from '@/components/auth/password-field';
import { Mail, Lock, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';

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
      className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium flex items-start gap-2.5 shadow-2xs"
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
    <div className="min-h-dvh flex flex-col bg-[#FAF7F2] dark:bg-[#0A0A0A] text-zinc-900 dark:text-zinc-50 transition-colors relative overflow-x-hidden selection:bg-[#FF5A1F]/20 selection:text-[#FF5A1F]">
      {/* Top Navigation Header */}
      <AuthHeader currentAction="signup" />

      {/* Ambient Decorative Lighting */}
      <div
        className="pointer-events-none absolute -top-40 -left-40 w-96 h-96 bg-[#FF5A1F]/15 rounded-full blur-[120px] -z-10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 -right-40 w-96 h-96 bg-[#FF5A1F]/10 rounded-full blur-[140px] -z-10"
        aria-hidden="true"
      />

      {/* Main Split-Screen Workspace */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-10 gap-6 lg:gap-12 relative z-10">
        {/* Left Section: Desktop Creator Character Illustration & Aura */}
        <section
          aria-label="Creator Mascot"
          className="hidden lg:flex lg:w-1/2 flex-col items-center justify-center relative select-none"
        >
          {/* Radial Orange Sun Backdrop (Matches Reference Aesthetic) */}
          <div
            className="absolute -inset-4 sm:-inset-8 bg-radial from-[#FF5A1F]/30 via-[#FF7A30]/15 to-transparent rounded-full blur-3xl pointer-events-none -z-10"
            aria-hidden="true"
          />

          {/* Floating Character Container (85-95% visual presence) */}
          <div className="relative flex flex-col items-center justify-center w-full max-w-[460px] lg:max-w-[500px] xl:max-w-[520px]">
            <div className="w-full relative aspect-[540/682] animate-creator-float rounded-[32px] sm:rounded-[36px] overflow-hidden">
              <Image
                src="/images/paytrail-creator.webp"
                alt="PayTrail Digital Creator Mascot"
                fill
                priority
                sizes="(max-width: 1024px) 460px, 520px"
                className="object-contain drop-shadow-[0_20px_40px_rgba(255,90,31,0.22)]"
              />
            </div>

            {/* Dynamic Ground Shadow Pulse */}
            <div
              className="w-48 sm:w-64 lg:w-72 h-4 sm:h-5 bg-[#0A0A0A]/15 dark:bg-black/60 rounded-full blur-md animate-shadow-pulse -mt-4 sm:-mt-6"
              aria-hidden="true"
            />
          </div>
        </section>

        {/* Right Section: Login Authentication Card */}
        <section
          aria-label="Account Login Card"
          className="w-full lg:w-1/2 flex flex-col items-center justify-center"
        >
          {/* Mobile Creator Avatar (Visible only on < lg screens to prioritize form) */}
          <div className="lg:hidden flex flex-col items-center justify-center mb-3">
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-[#FF5A1F]/40 shadow-lg shadow-[#FF5A1F]/20 animate-creator-float bg-[#FEF4EC] dark:bg-[#1A1614]">
              <Image
                src="/images/paytrail-creator.webp"
                alt="PayTrail Mascot"
                fill
                priority
                className="object-cover object-top scale-110"
              />
            </div>
          </div>

          <div className="w-full max-w-[460px] sm:max-w-[480px] rounded-[32px] sm:rounded-[36px] bg-white/95 dark:bg-[#141414]/95 backdrop-blur-xl border border-[#EBE7DF] dark:border-white/10 shadow-[0_20px_60px_-15px_rgba(255,90,31,0.12),0_10px_30px_-10px_rgba(0,0,0,0.06)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)] p-6 sm:p-9 lg:p-11 transition-all">
            {/* A. Brand Icon */}
            <div className="flex justify-center">
              <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-[#0A0A0A] dark:bg-white border-2 border-[#FF5A1F]/30 p-2.5 shadow-lg shadow-[#FF5A1F]/20 flex items-center justify-center hover:scale-105 transition-transform overflow-hidden">
                <Image
                  src="/images/logo-mark.webp"
                  alt="PayTrail Logo"
                  width={36}
                  height={36}
                  priority
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* B. Heading & Subtitle */}
            <div className="text-center mt-4 mb-5 sm:mb-6 space-y-1">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold font-display tracking-tight text-zinc-900 dark:text-zinc-50">
                Welcome Back
              </h1>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                Log in to continue your journey
              </p>
            </div>

            {/* Supabase Configuration Warning (Development Placeholder Guard) */}
            {isPlaceholderConfig && (
              <div className="mb-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs leading-relaxed">
                <strong>Configuration Notice:</strong> Supabase keys are currently set to placeholders in{' '}
                <code className="font-mono text-[11px] bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded">
                  .env.local
                </code>
                . Connect your Supabase project URL and anon key to enable live creator authentication.
              </div>
            )}

            {/* URL Search Params Error Banner */}
            <div className="mb-3">
              <Suspense fallback={null}>
                <AuthErrorBanner />
              </Suspense>
            </div>

            {/* Server Action Form Error Alert */}
            {state?.error && (
              <div
                role="alert"
                aria-live="assertive"
                className="mb-3 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium flex items-start gap-2.5 shadow-2xs"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{state.error}</p>
              </div>
            )}

            {/* Primary Authentication Form */}
            <form action={formAction} className="space-y-3.5 sm:space-y-4">
              {/* C. Email / Username Field (Pill Input) */}
              <div className="space-y-1">
                <label htmlFor="email" className="sr-only">
                  Email or Username
                </label>
                <div className="relative flex items-center">
                  <div className="absolute left-4.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500 pointer-events-none flex items-center justify-center">
                    <Mail className="size-5" />
                  </div>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="username email"
                    required
                    placeholder="Email or Username"
                    aria-label="Email or Username"
                    aria-invalid={Boolean(state?.fieldErrors?.email)}
                    aria-describedby={state?.fieldErrors?.email ? 'email-error' : undefined}
                    className="w-full h-12 sm:h-13 pl-12 pr-4 rounded-full border border-[#E5E2DC] dark:border-[#262626] bg-[#F9F7F4]/80 dark:bg-[#1A1A1A]/80 focus:bg-white dark:focus:bg-[#1A1A1A] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]/30 focus:border-[#FF5A1F] transition-all shadow-2xs"
                  />
                </div>
                {state?.fieldErrors?.email && (
                  <p id="email-error" className="text-xs text-red-600 dark:text-red-400 pl-4 pt-0.5">
                    {state.fieldErrors.email[0]}
                  </p>
                )}
              </div>

              {/* D. Password Field (Pill Input with Padlock and Eye Visibility Toggle) */}
              <div className="space-y-1">
                <label htmlFor="password" className="sr-only">
                  Password
                </label>
                <PasswordField
                  id="password"
                  name="password"
                  label=""
                  variant="pill"
                  icon={<Lock className="size-5" />}
                  autoComplete="current-password"
                  required
                  placeholder="Password"
                  showChecklist={false}
                  inputClassName="bg-[#F9F7F4]/80 dark:bg-[#1A1A1A]/80 focus:bg-white dark:focus:bg-[#1A1A1A] h-12 sm:h-13 text-sm sm:text-base pl-12 pr-12 rounded-full"
                  error={state?.fieldErrors?.password?.[0]}
                />
              </div>

              {/* E. Additional Options: Remember Me Checkbox & Forgot Password Link */}
              <div className="flex items-center justify-between px-1 text-xs sm:text-sm pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 select-none">
                  <input
                    type="checkbox"
                    name="remember"
                    id="remember"
                    className="w-4 h-4 rounded border-[#D5D2CC] dark:border-zinc-700 text-[#FF5A1F] focus:ring-[#FF5A1F]/30 accent-[#FF5A1F] cursor-pointer"
                  />
                  <span>Remember me</span>
                </label>
                <Link
                  href="/forgot-password"
                  className="font-medium text-[#FF5A1F] hover:text-[#E04810] dark:text-[#FF7A30] hover:underline underline-offset-4 transition-colors"
                >
                  Forgot password?
                </Link>
              </div>

              {/* F. Primary Login Button (Full-Width Orange Gradient Pill) */}
              <button
                type="submit"
                disabled={isPending}
                className="w-full h-12 sm:h-13 rounded-full bg-gradient-to-r from-[#FF5A1F] via-[#FF692B] to-[#FF7A30] hover:from-[#E64B12] hover:to-[#FF692B] text-white font-bold text-base sm:text-lg shadow-lg shadow-[#FF5A1F]/25 hover:shadow-xl hover:shadow-[#FF5A1F]/35 active:scale-[0.99] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2.5 transition-all group mt-1"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-white" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Log In</span>
                    <ArrowRight className="w-5 h-5 stroke-[2.5] group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>

            {/* G. Social Authentication Separator */}
            <div className="relative flex items-center justify-center my-5 sm:my-6" aria-hidden="true">
              <div className="w-full border-t border-[#E8E5DF] dark:border-[#262626]" />
              <span className="absolute px-3 bg-white dark:bg-[#141414] text-xs font-medium text-zinc-400 dark:text-zinc-500">
                Or log in with
              </span>
            </div>

            {/* Social Authentication: Supported OAuth Providers */}
            <div className="w-full">
              <GoogleSignInButton
                mode="signin"
                label="Continue with Google"
                className="w-full h-12 rounded-full border border-[#E5E2DC] dark:border-[#262626] bg-[#F9F7F4]/60 dark:bg-[#1A1A1A]/60 hover:bg-white dark:hover:bg-[#1A1A1A] hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-semibold text-sm shadow-2xs transition-all flex items-center justify-center gap-3 cursor-pointer active:scale-[0.99]"
              />
            </div>

            {/* H. Registration Section */}
            <div className="pt-4 text-center text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              Don&apos;t have an account?{' '}
              <Link
                href="/signup"
                className="font-bold text-[#FF5A1F] hover:text-[#E04810] dark:text-[#FF7A30] hover:underline underline-offset-4 transition-colors"
              >
                Sign Up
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
