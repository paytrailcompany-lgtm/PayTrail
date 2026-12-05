'use client';

import * as React from 'react';
import Link from 'next/link';
import { X, ShieldAlert } from 'lucide-react';

interface GoogleConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function GoogleConsentModal({
  isOpen,
  onClose,
  onConfirm,
}: GoogleConsentModalProps) {
  const [isAdult, setIsAdult] = React.useState(false);
  const [termsAccepted, setTermsAccepted] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleClose = React.useCallback(() => {
    setIsAdult(false);
    setTermsAccepted(false);
    setError(null);
    onClose();
  }, [onClose]);

  // Close on Escape
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  if (!isOpen) return null;

  const handleContinue = () => {
    if (!isAdult) {
      setError('Please confirm that you are 18 years of age or older.');
      return;
    }
    if (!termsAccepted) {
      setError('Please accept the Terms of Service and Privacy Notice.');
      return;
    }
    setError(null);
    onConfirm();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-consent-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div className="relative z-10 w-full max-w-sm rounded-2xl bg-white dark:bg-[#141414] border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#FF5A1F]/10 text-[#FF5A1F] flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h3 id="google-consent-title" className="font-display font-bold text-base text-zinc-900 dark:text-zinc-50">
                Confirm to continue
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Required before connecting with Google
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium">
            {error}
          </div>
        )}

        <div className="space-y-3 py-1 text-xs text-zinc-700 dark:text-zinc-300">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isAdult}
              onChange={(e) => setIsAdult(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border border-zinc-400 dark:border-zinc-600 text-[#FF5A1F] focus:ring-[#FF5A1F] accent-[#FF5A1F] cursor-pointer shrink-0"
            />
            <span className="leading-snug">I&apos;m 18 or older.</span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border border-zinc-400 dark:border-zinc-600 text-[#FF5A1F] focus:ring-[#FF5A1F] accent-[#FF5A1F] cursor-pointer shrink-0"
            />
            <span className="leading-snug">
              I agree to the{' '}
              <Link href="/terms" target="_blank" className="font-semibold text-zinc-900 dark:text-zinc-100 underline hover:text-[#FF5A1F]">
                Terms of Service
              </Link>{' '}
              and have read the{' '}
              <Link href="/privacy" target="_blank" className="font-semibold text-zinc-900 dark:text-zinc-100 underline hover:text-[#FF5A1F]">
                Privacy Notice
              </Link>.
            </span>
          </label>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-1/2 h-10 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleContinue}
            className="w-1/2 h-10 rounded-xl bg-[#FF5A1F] hover:bg-[#E04810] text-[#0A0A0A] text-xs font-bold transition-all shadow-xs active:scale-[0.99]"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
