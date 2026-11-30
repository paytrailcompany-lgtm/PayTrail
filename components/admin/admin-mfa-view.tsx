'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { Shield, KeyRound, AlertCircle, Loader2, QrCode, Copy, Check, ArrowLeft } from 'lucide-react';
import { verifyAdminMfaAction, enrollTotpFactorAction } from '@/app/(admin)/admin/actions';
import { AuthLayout } from '@/components/auth/auth-layout';
import { AuthMascot } from '@/components/auth/auth-mascot';
import { getAuthStrings } from '@/lib/i18n/auth';
import type { Locale } from '@/lib/i18n/types';

interface AdminMfaViewProps {
  isEnrolled: boolean;
  enrolledFactorId?: string;
  userEmail: string;
}

/**
 * Two-step verification screen styled identically to standard PayTrail auth screens.
 * Intentionally neutral copy — reveals nothing about internal roles or admin routes.
 */
export function AdminMfaView({
  isEnrolled,
  enrolledFactorId,
  userEmail,
}: AdminMfaViewProps) {
  const [locale, setLocale] = useState<Locale>('en');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const t = getAuthStrings(locale);

  // Enrollment state
  const [enrollmentFactor, setEnrollmentFactor] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const activeFactorId = enrolledFactorId || enrollmentFactor?.factorId;

  const handleEnrollment = () => {
    setError(null);
    startTransition(async () => {
      const res = await enrollTotpFactorAction();
      if (res.error || !res.factorId || !res.qrCode || !res.secret) {
        setError(res.error || 'Could not start authenticator setup. Please try again.');
        return;
      }
      setEnrollmentFactor({
        factorId: res.factorId,
        qrCode: res.qrCode,
        secret: res.secret,
      });
    });
  };

  const handleCopySecret = () => {
    if (enrollmentFactor?.secret) {
      navigator.clipboard.writeText(enrollmentFactor.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFactorId) {
      setError('Please generate your authenticator pairing key first.');
      return;
    }

    if (code.replace(/\D/g, '').length !== 6) {
      setError('Please enter a 6-digit verification code.');
      return;
    }

    setError(null);
    startTransition(async () => {
      const res = await verifyAdminMfaAction(activeFactorId, code);
      if (res.error) {
        setError(res.error);
        setCode('');
      }
    });
  };

  const leftPanel = (
    <div className="flex flex-col gap-5 animate-auth-slide-in">
      <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-[#FF5A1F]/15 text-[var(--auth-orange-text)] text-xs font-semibold">
        <Shield className="size-3.5" aria-hidden="true" />
        <span>PayTrail</span>
      </div>
      <div className="space-y-2.5">
        <h2 className="font-display text-[36px] xl:text-[42px] font-bold leading-[1.08] tracking-[-0.03em] text-zinc-950 dark:text-zinc-50">
          {t.mfa.leftHeadline}
        </h2>
        <p className="text-[16px] xl:text-[17px] leading-[1.5] text-zinc-600 dark:text-zinc-300 max-w-[480px]">
          {t.mfa.leftSubline}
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
      cardAriaLabel="Two-step verification"
    >
      <div className="mb-5 space-y-1">
        <h1 className="font-display text-[32px] font-bold leading-[1.15] tracking-[-0.02em] text-zinc-950 dark:text-zinc-50">
          {t.mfa.title}
        </h1>
        <p className="text-[15px] text-zinc-600 dark:text-zinc-400">
          {t.mfa.subtitle}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-4 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-[13px] font-medium flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      {/* Case 1: Factor already enrolled -> Standard 6-digit TOTP challenge */}
      {isEnrolled && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="totp-code"
              className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
            >
              {t.mfa.codeLabel}
            </label>
            <div className="relative flex items-center">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600 dark:text-zinc-400 pointer-events-none flex items-center justify-center">
                <KeyRound className="size-4.5" aria-hidden="true" />
              </div>
              <input
                id="totp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-full h-14 pl-11 pr-4 rounded-full border border-[var(--auth-input-border)] bg-[var(--auth-input-bg)] text-center text-xl font-mono tracking-[0.45em] text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F] focus:border-[#FF5A1F] transition-all shadow-2xs"
                autoFocus
                disabled={isPending}
              />
            </div>
            {userEmail && (
              <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
                Signed in as <span className="font-medium text-zinc-900 dark:text-zinc-200">{userEmail}</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isPending || code.length !== 6}
            className="w-full h-14 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#FF7A30] text-[#0A0A0A] font-bold text-base shadow-[0_12px_28px_-8px_rgba(255,90,31,0.45)] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-8px_rgba(255,90,31,0.55)] active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none cursor-pointer flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] dark:focus-visible:ring-white focus-visible:ring-offset-2"
          >
            {isPending ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-[#0A0A0A]" aria-hidden="true" />
                <span>{t.mfa.verifyingButton}</span>
              </>
            ) : (
              <span>{t.mfa.verifyButton}</span>
            )}
          </button>
        </form>
      )}

      {/* Case 2: Not enrolled -> TOTP pairing flow */}
      {!isEnrolled && !enrollmentFactor && (
        <div className="space-y-4">
          <p className="text-[14px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {t.mfa.enrollPrompt}
          </p>
          <button
            type="button"
            onClick={handleEnrollment}
            disabled={isPending}
            className="w-full h-14 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#FF7A30] text-[#0A0A0A] font-bold text-base shadow-[0_12px_28px_-8px_rgba(255,90,31,0.45)] hover:-translate-y-0.5 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 transition-all"
          >
            {isPending ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-[#0A0A0A]" aria-hidden="true" />
                <span>Preparing...</span>
              </>
            ) : (
              <>
                <QrCode className="w-5 h-5" aria-hidden="true" />
                <span>{t.mfa.enrollButton}</span>
              </>
            )}
          </button>
        </div>
      )}

      {!isEnrolled && enrollmentFactor && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col items-center justify-center p-3 bg-white rounded-2xl border border-[var(--auth-card-border)]">
            <img
              src={enrollmentFactor.qrCode}
              alt="Authenticator QR code"
              className="w-40 h-40"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[13px] text-zinc-600 dark:text-zinc-400">
              <span>Setup key:</span>
              <button
                type="button"
                onClick={handleCopySecret}
                className="font-semibold text-[var(--auth-orange-text)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{copied ? 'Copied' : 'Copy key'}</span>
              </button>
            </div>
            <div className="bg-[var(--auth-input-bg)] px-3 py-2 rounded-xl font-mono text-xs text-zinc-800 dark:text-zinc-200 break-all select-all border border-[var(--auth-card-border)]">
              {enrollmentFactor.secret}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[var(--auth-card-border)]">
            <label
              htmlFor="confirm-code"
              className="block text-sm font-medium text-zinc-900 dark:text-zinc-100"
            >
              {t.mfa.codeLabel}
            </label>
            <input
              id="confirm-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="w-full h-14 px-4 rounded-full border border-[var(--auth-input-border)] bg-[var(--auth-input-bg)] text-center text-xl font-mono tracking-[0.4em] text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F] focus:border-[#FF5A1F]"
              autoFocus
              disabled={isPending}
            />
          </div>

          <button
            type="submit"
            disabled={isPending || code.length !== 6}
            className="w-full h-14 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#FF7A30] text-[#0A0A0A] font-bold text-base shadow-[0_12px_28px_-8px_rgba(255,90,31,0.45)] hover:-translate-y-0.5 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 transition-all"
          >
            {isPending ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-[#0A0A0A]" aria-hidden="true" />
                <span>{t.mfa.verifyingButton}</span>
              </>
            ) : (
              <span>{t.mfa.verifyButton}</span>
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
          <span>{t.mfa.backToLogin}</span>
        </Link>
      </div>
    </AuthLayout>
  );
}
