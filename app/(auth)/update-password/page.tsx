'use client';

import * as React from 'react';
import Link from 'next/link';
import { useActionState, Suspense } from 'react';
import { updatePasswordAction } from '../actions';
import { AuthHeader } from '@/components/auth/auth-header';
import { PasswordField } from '@/components/auth/password-field';
import { ArrowRight, AlertCircle, Loader2 } from 'lucide-react';

function UpdatePasswordForm() {
  const [state, formAction, isPending] = useActionState(updatePasswordAction, null);

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF7F2] dark:bg-[#0A0A0A] text-zinc-900 dark:text-zinc-50 transition-colors">
      <AuthHeader currentAction="login" />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[440px] bg-white dark:bg-[#141414] rounded-2xl border border-[#E5E2DC] dark:border-[#262626] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-900 dark:text-zinc-50">
              Set a new password
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Ensure your new password contains at least 8 characters, 1 uppercase letter, and 1 number.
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

          <form action={formAction} className="space-y-4">
            <PasswordField
              id="password"
              name="password"
              label="New password"
              autoComplete="new-password"
              required
              placeholder="Create a strong password"
              error={state?.fieldErrors?.password?.[0]}
              showChecklist={true}
            />

            <PasswordField
              id="confirmPassword"
              name="confirmPassword"
              label="Confirm new password"
              autoComplete="new-password"
              required
              placeholder="Re-type your password"
              error={state?.fieldErrors?.confirmPassword?.[0]}
              showChecklist={false}
            />

            <button
              type="submit"
              disabled={isPending}
              className="w-full h-12 rounded-xl bg-[#FF5A1F] hover:bg-[#E04810] text-[#0A0A0A] font-bold text-sm tracking-wide transition-all shadow-sm active:scale-[0.99] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#0A0A0A]" />
                  <span>Updating password...</span>
                </>
              ) : (
                <>
                  <span>Update password</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </>
              )}
            </button>
          </form>

          <div className="pt-3 border-t border-[#E5E2DC] dark:border-[#262626] text-center text-xs">
            <Link
              href="/login"
              className="font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:underline"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function UpdatePasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#FAF7F2] dark:bg-[#0A0A0A]" />}>
      <UpdatePasswordForm />
    </Suspense>
  );
}
