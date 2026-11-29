'use client';

import * as React from 'react';
import { useState, useEffect, useTransition } from 'react';
import Link from 'next/link';
import {
  MessageSquare,
  Mic,
  CheckCircle2,
  AlertCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Trash2,
  Send,
  Lock,
  Copy,
  Check,
  ExternalLink,
  QrCode,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TurnstileWidget } from '@/components/get-paid/turnstile-widget';
import { WhatsAppIcon } from '@/components/shared/social-icons';
import {
  startWhatsAppVerificationAction,
  getVerificationStatusAction,
  cancelVerificationAction,
  unlinkWhatsAppAccountAction,
} from '@/app/(dashboard)/settings/whatsapp/actions';
import { cn } from '@/lib/utils';

export interface WhatsAppSettingsFormProps {
  initialAccount?: {
    phone: string;
    is_verified: boolean;
    is_opted_out: boolean;
    consent_given_at: string | null;
  } | null;
  initialMaskedPhone?: string;
  isInitialVerified?: boolean;
  planName: string;
  monthlyQuota: number;
  usedThisMonth: number;
}

type FlowState = 'not_connected' | 'waiting_for_message' | 'verified' | 'failed_or_expired';

interface ActiveVerification {
  verificationId: string;
  code: string;
  waUrl: string;
  qrDataUrl: string;
  expiresAt: string;
  maskedPhone: string;
}

export function WhatsAppSettingsForm({
  initialAccount,
  initialMaskedPhone,
  isInitialVerified,
  planName,
  monthlyQuota,
  usedThisMonth,
}: WhatsAppSettingsFormProps) {
  const isInitiallyConnected = Boolean(isInitialVerified || initialAccount?.is_verified);

  const [flowState, setFlowState] = useState<FlowState>(
    isInitiallyConnected ? 'verified' : 'not_connected'
  );
  const [phone, setPhone] = useState('+91 ');
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [isPending, startTransition] = useTransition();

  const [activeVerification, setActiveVerification] = useState<ActiveVerification | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(600);
  const [hasCopied, setHasCopied] = useState(false);
  const [showQrCode, setShowQrCode] = useState(false);
  const [maskedPhone, setMaskedPhone] = useState(
    initialMaskedPhone || (initialAccount?.phone ? initialAccount.phone : '')
  );

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 1. Countdown Timer for active verification session (10 minutes)
  useEffect(() => {
    if (flowState !== 'waiting_for_message' || !activeVerification?.expiresAt) {
      return;
    }

    const targetTime = new Date(activeVerification.expiresAt).getTime();

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((targetTime - Date.now()) / 1000));
      setSecondsLeft(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        setFlowState('failed_or_expired');
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [flowState, activeVerification?.expiresAt]);

  // 2. Safe Polling: Checks verification status every 3 seconds while waiting
  useEffect(() => {
    if (flowState !== 'waiting_for_message' || !activeVerification?.verificationId) {
      return;
    }

    const pollInterval = setInterval(async () => {
      try {
        const res = await getVerificationStatusAction(activeVerification.verificationId);
        if (res.isVerified) {
          clearInterval(pollInterval);
          setMaskedPhone(res.maskedPhone || activeVerification.maskedPhone);
          setFlowState('verified');
          setActiveVerification(null);
        } else if (res.status === 'expired' || res.status === 'failed') {
          clearInterval(pollInterval);
          setFlowState('failed_or_expired');
        }
      } catch {
        // network retry on next tick
      }
    }, 3000);

    return () => clearInterval(pollInterval);
  }, [flowState, activeVerification?.verificationId]);

  // Handle Start Verification (Server Action with Turnstile + Rate Limit)
  const handleStartVerification = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Auto-normalize phone number (remove spaces, hyphens, brackets; default Indian 10-digit to +91)
    let cleanPhone = phone.trim().replace(/[\s\-()]/g, '');
    if (!cleanPhone.startsWith('+')) {
      if (cleanPhone.startsWith('91') && cleanPhone.length === 12) {
        cleanPhone = `+${cleanPhone}`;
      } else if (cleanPhone.length === 10) {
        cleanPhone = `+91${cleanPhone}`;
      } else if (cleanPhone.startsWith('0') && cleanPhone.length === 11) {
        cleanPhone = `+91${cleanPhone.slice(1)}`;
      } else {
        cleanPhone = `+${cleanPhone}`;
      }
    }

    startTransition(async () => {
      const res = await startWhatsAppVerificationAction({
        phone: cleanPhone,
        turnstileToken,
      });

      if (res.error) {
        setErrorMessage(res.error);
      } else if (res.success && res.verificationId && res.code && res.waUrl) {
        setActiveVerification({
          verificationId: res.verificationId,
          code: res.code,
          waUrl: res.waUrl,
          qrDataUrl: res.qrDataUrl || '',
          expiresAt: res.expiresAt || new Date(Date.now() + 600000).toISOString(),
          maskedPhone: res.maskedPhone || cleanPhone,
        });
        setSecondsLeft(600);
        setFlowState('waiting_for_message');
      }
    });
  };

  // Handle Cancel / Abort Verification
  const handleCancelVerification = () => {
    if (activeVerification?.verificationId) {
      cancelVerificationAction(activeVerification.verificationId);
    }
    setActiveVerification(null);
    setFlowState('not_connected');
    setErrorMessage(null);
  };

  // Handle Unlink / Disconnect
  const handleUnlink = () => {
    if (!confirm('Are you sure you want to disconnect your WhatsApp number from PayTrail?')) {
      return;
    }

    startTransition(async () => {
      const res = await unlinkWhatsAppAccountAction();
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setFlowState('not_connected');
        setMaskedPhone('');
        setPhone('+91 ');
        setActiveVerification(null);
      }
    });
  };

  const handleCopyCode = () => {
    if (!activeVerification?.code) return;
    navigator.clipboard.writeText(`VERIFY ${activeVerification.code}`);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 2000);
  };

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Error Alert Display */}
      {errorMessage && (
        <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 flex items-start gap-2.5 text-sm font-medium text-destructive">
          <AlertCircle className="size-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold">Verification Notice</span>
            <p className="text-xs text-destructive/90">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Main Container Card */}
      <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-foreground/10">
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <MessageSquare className="size-6" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-foreground">
                WhatsApp Assistant &amp; Number Verification
              </h2>
              <p className="text-xs text-muted-foreground">
                Prove ownership of your personal WhatsApp to enable voice deal extraction and automated client follow-ups.
              </p>
            </div>
          </div>

          <span
            className={cn(
              'text-xs font-mono font-bold px-2.5 py-1 rounded-full border',
              flowState === 'verified'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                : flowState === 'waiting_for_message'
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 animate-pulse'
                  : 'bg-muted text-muted-foreground border-foreground/15'
            )}
          >
            {flowState === 'verified'
              ? 'Verified & Connected'
              : flowState === 'waiting_for_message'
                ? 'Waiting for Inbound Message'
                : 'Not Connected'}
          </span>
        </div>

        {/* =========================================================================
            STATE 1: NOT CONNECTED (Phone Input + Turnstile + Consent Explanation)
        ========================================================================= */}
        {flowState === 'not_connected' && (
          <form onSubmit={handleStartVerification} className="space-y-5 max-w-lg">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-foreground">
                Your Personal WhatsApp Mobile Number *
              </label>
              <div className="relative">
                <Input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="font-mono text-sm font-bold pl-9"
                  disabled={isPending}
                />
                <Phone className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Include country code (+91 for India). We use cryptographic ownership verification via an inbound message from your WhatsApp app.
              </p>
            </div>

            {/* Cloudflare Turnstile Challenge */}
            <div className="pt-1">
              <TurnstileWidget onVerify={(token) => setTurnstileToken(token)} />
            </div>

            {/* Statutory Messaging Consent & Privacy Explanation */}
            <div className="p-4 rounded-xl border border-foreground/10 bg-muted/30 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-foreground">
                <ShieldCheck className="size-4 text-brand" />
                <span>What you are agreeing to:</span>
              </div>
              <ul className="space-y-1.5 text-muted-foreground list-disc list-inside leading-relaxed text-[11px]">
                <li>
                  PayTrail will <strong>only message you</strong> to confirm brand deals you dictate via voice notes or text briefs.
                </li>
                <li>
                  Your phone number is stored <strong>encrypted at rest (AES-256-GCM)</strong> and never shared, sold, or used for spam.
                </li>
                <li>
                  You can instantly unsubscribe anytime by replying <strong>STOP</strong> directly in the WhatsApp chat.
                </li>
                <li>
                  This phone number is <strong>not</strong> used to log in, recover passwords, or create user sessions.
                </li>
              </ul>
            </div>

            <Button
              type="submit"
              variant="brand"
              disabled={isPending}
              className="w-full sm:w-auto font-bold gap-2 shadow-hard-orange"
            >
              <Send className="size-4" />
              <span>{isPending ? 'Initiating Verification...' : 'Start WhatsApp Verification'}</span>
            </Button>
          </form>
        )}

        {/* =========================================================================
            STATE 2: WAITING FOR INBOUND MESSAGE (Code + Deep Link + QR + Polling)
        ========================================================================= */}
        {flowState === 'waiting_for_message' && activeVerification && (
          <div className="space-y-6">
            {/* Countdown Banner */}
            <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-medium">
                <Clock className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  Waiting for inbound WhatsApp message from{' '}
                  <strong className="font-mono">{activeVerification.maskedPhone}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-muted-foreground font-mono">Time Remaining:</span>
                <span className="font-mono font-bold text-amber-700 dark:text-amber-400 bg-background/80 px-2 py-0.5 rounded border border-amber-500/30 text-xs">
                  {formatCountdown(secondsLeft)}
                </span>
              </div>
            </div>

            {/* Instructions */}
            <div className="space-y-4">
              <div className="text-xs text-foreground/80 leading-relaxed space-y-1">
                <p className="font-semibold text-foreground">
                  Step 2 of 2: Send your one-time verification code from WhatsApp
                </p>
                <p className="text-muted-foreground">
                  Tap the button below on your phone, or scan the QR code. Your WhatsApp will open with the pre-filled verification message. Hit <strong>Send</strong>.
                </p>
              </div>

              {/* Action 1: Open WhatsApp Primary Button */}
              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href={activeVerification.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-colors touch-manipulation"
                >
                  <WhatsAppIcon className="size-5 shrink-0" />
                  <span>Open WhatsApp &amp; Send Code</span>
                  <ExternalLink className="size-4 shrink-0 opacity-80" />
                </a>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyCode}
                  className="font-bold text-xs gap-1.5 h-auto py-3.5"
                >
                  {hasCopied ? (
                    <>
                      <Check className="size-4 text-emerald-600" />
                      <span>Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-4" />
                      <span>Copy: VERIFY {activeVerification.code}</span>
                    </>
                  )}
                </Button>
              </div>

              {/* Code Highlight Box */}
              <div className="p-4 rounded-xl border border-foreground/15 bg-muted/40 max-w-md flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                    Your One-Time Code
                  </span>
                  <span className="font-mono font-black text-2xl tracking-widest text-foreground">
                    {activeVerification.code}
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground text-right">
                  <span>Single-use</span>
                  <br />
                  <span>Expires in 10 min</span>
                </div>
              </div>

              {/* Action 2: Desktop QR Code Toggle */}
              {activeVerification.qrDataUrl && (
                <div className="pt-2 border-t border-foreground/10 space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowQrCode((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                  >
                    <QrCode className="size-4" />
                    <span>{showQrCode ? 'Hide QR Code' : 'On a computer? Scan QR Code with your phone'}</span>
                  </button>

                  {showQrCode && (
                    <div className="p-4 rounded-xl border border-foreground/15 bg-background inline-block text-center space-y-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activeVerification.qrDataUrl}
                        alt="Scan QR code with your mobile camera to verify on WhatsApp"
                        className="size-48 mx-auto rounded-lg"
                      />
                      <p className="text-[11px] text-muted-foreground max-w-xs">
                        Point your mobile camera or WhatsApp QR scanner at this code to open the verification message.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Waiting indicator & Cancel */}
            <div className="pt-4 border-t border-foreground/10 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-muted-foreground">
                <span className="size-2 rounded-full bg-emerald-500 animate-ping" />
                <span>Listening for your WhatsApp message...</span>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCancelVerification}
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                Cancel &amp; Change Number
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STATE 3: VERIFIED & CONNECTED (Masked Phone, Quota, Voice Assistant Instructions)
        ========================================================================= */}
        {flowState === 'verified' && (
          <div className="space-y-6">
            <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                  Verified WhatsApp Number (Owner Confirmed)
                </span>
                <div className="font-mono text-base font-bold text-foreground flex items-center gap-2 pt-0.5">
                  <Phone className="size-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{maskedPhone || 'Connected'}</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Encrypted at rest with AES-256-GCM. Unlinked at any time.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFlowState('not_connected');
                    setPhone('+91 ');
                  }}
                  disabled={isPending}
                  className="text-xs font-semibold"
                >
                  <RotateCcw className="size-3.5 mr-1" />
                  Change Number
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleUnlink}
                  disabled={isPending}
                  className="text-xs font-semibold text-destructive hover:bg-destructive/10 border-destructive/30"
                >
                  <Trash2 className="size-3.5 mr-1" />
                  Disconnect
                </Button>
              </div>
            </div>

            {/* Quota Progress */}
            <div className="p-4 rounded-xl border border-foreground/15 bg-card space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <Mic className="size-4 text-brand" />
                  Voice Deal Extraction Quota ({planName} Plan)
                </span>
                <span className="font-mono font-bold text-foreground">
                  {usedThisMonth} / {monthlyQuota} used this month
                </span>
              </div>

              {/* Progress bar */}
              <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-brand rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.round((usedThisMonth / (monthlyQuota || 1)) * 100))}%`,
                  }}
                />
              </div>

              {monthlyQuota === 0 && (
                <p className="text-[11px] text-brand pt-1">
                  Voice note deal extraction requires Basic or Pro plan.{' '}
                  <Link href="/#pricing" className="underline font-bold">
                    Upgrade here &rarr;
                  </Link>
                </p>
              )}
            </div>

            {/* Instructions: How to Log Brand Deals */}
            <div className="p-4 rounded-xl border border-brand/30 bg-brand-tint/20 dark:bg-brand/10 space-y-3">
              <span className="text-xs font-bold text-brand-dark dark:text-brand flex items-center gap-1.5">
                <Sparkles className="size-4" />
                How to Log Brand Deals via WhatsApp Voice Notes
              </span>

              <ol className="text-xs text-foreground/80 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Open your WhatsApp conversation with the PayTrail Assistant.
                </li>
                <li>
                  Send an audio voice note or text brief in <strong>Hindi, English, or Hinglish</strong> (e.g.{' '}
                  <span className="font-mono text-[11px] bg-background/50 px-1 py-0.5 rounded">
                    &ldquo;Nykaa deal, 40000 rupees, 2 reels, net 30 days&rdquo;
                  </span>
                  ).
                </li>
                <li>
                  PayTrail AI automatically extracts the brand name, fee, deliverables, and payment milestones, then replies with a summary card.
                </li>
                <li>
                  Tap <strong>[Save Deal]</strong> in WhatsApp to sync directly to your PayTrail dashboard.
                </li>
              </ol>
            </div>
          </div>
        )}

        {/* =========================================================================
            STATE 4: FAILED OR EXPIRED (Generic failure notice & retry)
        ========================================================================= */}
        {flowState === 'failed_or_expired' && (
          <div className="p-6 rounded-xl border border-destructive/30 bg-destructive/10 text-center space-y-4 max-w-md mx-auto">
            <div className="size-12 rounded-full bg-destructive/20 text-destructive flex items-center justify-center mx-auto">
              <AlertCircle className="size-6" />
            </div>

            <div className="space-y-1">
              <h3 className="font-display font-bold text-base text-foreground">
                Verification Expired or Incomplete
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Verification codes are valid for 10 minutes and require an exact match from the sender&apos;s phone. Please start a fresh verification session.
              </p>
            </div>

            <Button
              type="button"
              variant="brand"
              onClick={() => {
                setFlowState('not_connected');
                setActiveVerification(null);
                setErrorMessage(null);
              }}
              className="font-bold text-xs gap-1.5 shadow-hard-orange"
            >
              <RotateCcw className="size-3.5" />
              <span>Try Again</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
