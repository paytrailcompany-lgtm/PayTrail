'use client';

import * as React from 'react';
import Link from 'next/link';
import { useActionState, Suspense } from 'react';
import { requestPasswordResetAction } from '../actions';
import { AuthHeader } from '@/components/auth/auth-header';
import { ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(requestPasswordResetAction, null);

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF7F2] dark:bg-[#0A0A0A] text-zinc-900 dark:text-zinc-50 transition-colors">
      <AuthHeader currentAction="login" />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[440px] bg-white dark:bg-[#141414] rounded-2xl border border-[#E5E2DC] dark:border-[#262626] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-900 dark:text-zinc-50">
              Reset your password
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Enter your email address and we will dispatch a secure recovery link if an account exists.
            </p>
          </div>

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

          {state?.success ? (
            <div
              role="status"
              aria-live="polite"
              className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-900 dark:text-emerald-200 space-y-2 animate-in fade-in duration-300"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h2 className="text-sm font-bold">Check your inbox</h2>
              </div>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                If a matching account is registered, a password recovery link has been dispatched. The link expires shortly and can only be used once.
              </p>
            </div>
          ) : (
            <form action={formAction} className="space-y-4">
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

              <button
                type="submit"
                disabled={isPending}
                className="w-full h-12 rounded-xl bg-[#FF5A1F] hover:bg-[#E04810] text-[#0A0A0A] font-bold text-sm tracking-wide transition-all shadow-sm active:scale-[0.99] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#0A0A0A]" />
                    <span>Sending reset link...</span>
                  </>
                ) : (
                  <>
                    <span>Send reset link</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </>
                )}
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-[#E5E2DC] dark:border-[#262626] text-center text-xs">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to sign in</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#FAF7F2] dark:bg-[#0A0A0A]" />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
