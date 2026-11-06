'use client';

import React, { useState, useTransition } from 'react';
import { Shield, KeyRound, AlertCircle, Loader2, QrCode, Copy, Check } from 'lucide-react';
import { verifyAdminMfaAction, enrollTotpFactorAction } from '@/app/(admin)/admin/actions';

interface AdminMfaViewProps {
  isEnrolled: boolean;
  enrolledFactorId?: string;
  userEmail: string;
}

export function AdminMfaView({
  isEnrolled,
  enrolledFactorId,
  userEmail,
}: AdminMfaViewProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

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
        setError(res.error || 'Failed to initiate MFA enrollment.');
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

  return (
    <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
      {/* Header Badge */}
      <div className="flex items-center space-x-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-[#FF5A1F]/10 border border-[#FF5A1F]/20 flex items-center justify-center text-[#FF5A1F]">
          <Shield className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-zinc-100">Owner Authentication</h1>
          <p className="text-xs text-zinc-400 font-mono">Assurance Level AAL2 Required</p>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-3.5 rounded-xl bg-red-950/50 border border-red-800/60 flex items-start space-x-3 text-red-200 text-xs">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      {/* Case 1: Factor already enrolled -> Standard 6-digit TOTP challenge */}
      {isEnrolled && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="totp-code" className="text-xs font-medium text-zinc-300">
              Authenticator 6-Digit Code
            </label>
            <div className="relative">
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
                className="w-full bg-zinc-950 border border-zinc-700/80 rounded-xl px-4 py-3 text-center text-2xl font-mono tracking-[0.5em] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]/50 focus:border-[#FF5A1F]"
                autoFocus
                disabled={isPending}
              />
              <KeyRound className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
            </div>
            <p className="text-[11px] text-zinc-500">
              Enter the code currently displayed in your authenticator app for{' '}
              <span className="text-zinc-400 font-medium">{userEmail}</span>.
            </p>
          </div>

          <button
            type="submit"
            disabled={isPending || code.length !== 6}
            className="w-full bg-[#FF5A1F] hover:bg-[#E04D15] disabled:opacity-50 disabled:pointer-events-none text-white font-medium py-3 rounded-xl text-sm transition-colors flex items-center justify-center space-x-2"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying...</span>
              </>
            ) : (
              <span>Unlock Admin Session</span>
            )}
          </button>
        </form>
      )}

      {/* Case 2: Not enrolled -> First-time TOTP pairing flow */}
      {!isEnrolled && !enrollmentFactor && (
        <div className="space-y-5">
          <p className="text-xs text-zinc-300 leading-relaxed">
            Admin access requires multi-factor authentication (AAL2). To pair your authenticator app (Google Authenticator, Apple Passwords, or 1Password), click below.
          </p>
          <button
            type="button"
            onClick={handleEnrollment}
            disabled={isPending}
            className="w-full bg-[#FF5A1F] hover:bg-[#E04D15] text-white font-medium py-3 rounded-xl text-sm transition-colors flex items-center justify-center space-x-2"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating Pairing Key...</span>
              </>
            ) : (
              <>
                <QrCode className="w-4 h-4" />
                <span>Pair Authenticator App</span>
              </>
            )}
          </button>
        </div>
      )}

      {!isEnrolled && enrollmentFactor && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex flex-col items-center justify-center p-4 bg-white rounded-xl">
            <img
              src={enrollmentFactor.qrCode}
              alt="MFA QR Code"
              className="w-44 h-44"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Secret Key (Manual Entry):</span>
              <button
                type="button"
                onClick={handleCopySecret}
                className="text-[#FF5A1F] hover:underline flex items-center space-x-1"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy Key'}</span>
              </button>
            </div>
            <div className="bg-zinc-950 px-3 py-2 rounded-lg font-mono text-xs text-zinc-300 break-all select-all border border-zinc-800">
              {enrollmentFactor.secret}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-zinc-800">
            <label htmlFor="confirm-code" className="text-xs font-medium text-zinc-300">
              Verify Pairing Code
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
              className="w-full bg-zinc-950 border border-zinc-700/80 rounded-xl px-4 py-3 text-center text-xl font-mono tracking-[0.4em] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]/50 focus:border-[#FF5A1F]"
              autoFocus
              disabled={isPending}
            />
          </div>

          <button
            type="submit"
            disabled={isPending || code.length !== 6}
            className="w-full bg-[#FF5A1F] hover:bg-[#E04D15] disabled:opacity-50 text-white font-medium py-3 rounded-xl text-sm transition-colors flex items-center justify-center space-x-2"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Activating Factor...</span>
              </>
            ) : (
              <span>Confirm & Activate MFA</span>
            )}
          </button>
        </form>
      )}

      {/* Recovery Guidance Footer */}
      <div className="mt-6 pt-5 border-t border-zinc-800/80 text-[11px] text-zinc-500 leading-relaxed">
        <p>
          <strong className="text-zinc-400">Emergency Recovery:</strong> If your authenticator device is lost, access can only be restored via offline emergency recovery codes stored in your master vault. No remote bypass exists.
        </p>
      </div>
    </div>
  );
}
