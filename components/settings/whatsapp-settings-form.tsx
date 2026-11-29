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
  Crown,
  Volume2,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
  isOwner?: boolean;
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
  isOwner = false,
}: WhatsAppSettingsFormProps) {
  const isInitiallyConnected = Boolean(isInitialVerified || initialAccount?.is_verified);

  const [flowState, setFlowState] = useState<FlowState>(
    isInitiallyConnected ? 'verified' : 'not_connected'
  );
  const [phone, setPhone] = useState('+91 ');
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

  // 2. Safe Polling: Checks verification status every 2.5 seconds while waiting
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
    }, 2500);

    return () => clearInterval(pollInterval);
  }, [flowState, activeVerification?.verificationId]);

  // Handle Start Verification (Server Action with Inbound Handshake)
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
        <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 flex items-start gap-3 text-sm font-medium text-destructive transition-all">
          <AlertCircle className="size-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-xs uppercase tracking-wider">Verification Notice</span>
            <p className="text-xs text-destructive/90 leading-relaxed">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Main Container Card */}
      <div className="rounded-2xl border border-foreground/15 bg-card shadow-soft overflow-hidden">
        {/* Top Header Bar */}
        <div className="p-6 border-b border-foreground/10 bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="size-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <MessageSquare className="size-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-black text-lg text-foreground">
                  WhatsApp Voice Assistant
                </h2>
                {isOwner && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                    <Crown className="size-3 text-amber-500" />
                    Owner Superuser
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Prove ownership of your WhatsApp via 1-tap handshake to dictate brand deals on the fly.
              </p>
            </div>
          </div>

          <span
            className={cn(
              'text-xs font-mono font-bold px-3 py-1.5 rounded-full border self-start sm:self-auto flex items-center gap-1.5',
              flowState === 'verified'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                : flowState === 'waiting_for_message'
                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30'
                  : 'bg-muted text-muted-foreground border-foreground/15'
            )}
          >
            <span
              className={cn(
                'size-2 rounded-full',
                flowState === 'verified'
                  ? 'bg-emerald-500'
                  : flowState === 'waiting_for_message'
                    ? 'bg-amber-500 animate-ping'
                    : 'bg-muted-foreground/40'
              )}
            />
            {flowState === 'verified'
              ? 'Connected & Active'
              : flowState === 'waiting_for_message'
                ? 'Listening for Handshake'
                : 'Not Connected'}
          </span>
        </div>

        {/* =========================================================================
            STATE 1: NOT CONNECTED (World-Class 2-Column Split Hero Layout)
        ========================================================================= */}
        {flowState === 'not_connected' && (
          <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Feature Highlights & Voice Note Audio Preview */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-brand">
                  Instant Handshake Verification
                </span>
                <h3 className="font-display font-black text-xl text-foreground leading-tight">
                  Speak your brand deals. PayTrail handles the rest.
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  No SMS verification codes, no friction, and zero telephony spam. Connect your WhatsApp in under 30 seconds to extract deal milestones directly from voice dictation.
                </p>
              </div>

              {/* Interactive Audio Note Mockup Card */}
              <div className="p-4 rounded-xl border border-foreground/15 bg-background shadow-sm space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-foreground font-semibold">
                    <Volume2 className="size-4 text-emerald-500" />
                    <span>Sample Voice Dictation Brief</span>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground">0:07 • Hindi / Hinglish</span>
                </div>

                <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-xs text-foreground/90 font-mono leading-relaxed">
                  &ldquo;Nykaa Diwali campaign, 40,000 rupees total, 2 Instagram reels deliverable, payment terms net 30 days.&rdquo;
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-foreground/5 border border-foreground/10 text-muted-foreground">
                    ✓ Brand: Nykaa
                  </span>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-foreground/5 border border-foreground/10 text-muted-foreground">
                    ✓ Fee: ₹40,000
                  </span>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-foreground/5 border border-foreground/10 text-muted-foreground">
                    ✓ Due: Net 30
                  </span>
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-brand/10 border border-brand/30 text-brand font-bold">
                    → Auto-Synced to Dashboard
                  </span>
                </div>
              </div>

              {/* 3 Value Pillars */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-xl border border-foreground/10 bg-muted/20 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <Mic className="size-3.5 text-brand" />
                    <span>Multi-Lingual</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    Speaks fluent English, Hindi, and Hinglish slang.
                  </p>
                </div>

                <div className="p-3 rounded-xl border border-foreground/10 bg-muted/20 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <Zap className="size-3.5 text-amber-500" />
                    <span>Instant Sync</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    AI structures deliverables and payment milestones.
                  </p>
                </div>

                <div className="p-3 rounded-xl border border-foreground/10 bg-muted/20 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <Lock className="size-3.5 text-emerald-500" />
                    <span>AES-256-GCM</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    Stored encrypted at rest. Revoke anytime by typing STOP.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Connection Form Card */}
            <div className="lg:col-span-5 p-5 rounded-2xl border border-foreground/15 bg-background shadow-md space-y-5">
              <div>
                <h4 className="font-display font-bold text-base text-foreground">
                  Connect Your Mobile Number
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  We use a 1-tap WhatsApp handshake. No SMS OTP required.
                </p>
              </div>

              <form onSubmit={handleStartVerification} className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-foreground">
                    Personal WhatsApp Number *
                  </label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-xs font-mono font-bold text-foreground pointer-events-none border-r border-foreground/15 pr-2.5">
                      <span className="text-sm">🇮🇳</span>
                      <span>+91</span>
                    </div>
                    <Input
                      type="tel"
                      required
                      value={phone.replace(/^\+91\s?/, '')}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^\d\s]/g, '');
                        setPhone(`+91 ${raw}`);
                      }}
                      placeholder="98765 43210"
                      className="font-mono text-sm font-bold pl-20 h-12"
                      disabled={isPending}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Enter your 10-digit Indian mobile number.
                  </p>
                </div>

                {/* Privacy Guarantee Box */}
                <div className="p-3.5 rounded-xl border border-foreground/10 bg-muted/30 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-foreground">
                    <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Privacy &amp; Anti-Spam Guarantee:</span>
                  </div>
                  <ul className="text-[11px] text-muted-foreground space-y-1 list-disc list-inside leading-relaxed">
                    <li>PayTrail will <strong>only message you</strong> to confirm brand deals you dictate.</li>
                    <li>Zero marketing broadcasts or unsolicited spam messages.</li>
                    <li>Unlink or unsubscribe anytime by replying <strong>STOP</strong> directly in chat.</li>
                  </ul>
                </div>

                <Button
                  type="submit"
                  variant="brand"
                  disabled={isPending}
                  className="w-full h-12 font-bold text-sm gap-2 shadow-hard-orange"
                >
                  <Send className="size-4" />
                  <span>{isPending ? 'Preparing Handshake...' : 'Start WhatsApp Verification'}</span>
                  <ArrowRight className="size-4 ml-auto" />
                </Button>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================================
            STATE 2: WAITING FOR INBOUND MESSAGE (Clean Handshake & Pulse Radar)
        ========================================================================= */}
        {flowState === 'waiting_for_message' && activeVerification && (
          <div className="p-6 max-w-2xl mx-auto space-y-6">
            {/* Countdown Banner */}
            <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-300 font-medium">
                <Clock className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  Waiting for inbound WhatsApp handshake from{' '}
                  <strong className="font-mono">{activeVerification.maskedPhone}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-muted-foreground font-mono">Time Left:</span>
                <span className="font-mono font-bold text-amber-700 dark:text-amber-400 bg-background/80 px-2.5 py-1 rounded border border-amber-500/30 text-xs">
                  {formatCountdown(secondsLeft)}
                </span>
              </div>
            </div>

            {/* Handshake Action Card */}
            <div className="p-6 rounded-2xl border border-foreground/15 bg-background shadow-md text-center space-y-5">
              <div className="space-y-1.5">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Step 2 of 2: Inbound WhatsApp Handshake
                </span>
                <h3 className="font-display font-black text-xl text-foreground">
                  Send Your One-Time Handshake Message
                </h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                  Tap the button below on your phone, or scan the QR code. Your WhatsApp will open with the pre-filled verification code. Hit <strong>Send</strong>.
                </p>
              </div>

              {/* Primary Emerald WhatsApp CTA Button */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <a
                  href={activeVerification.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-all touch-manipulation hover:scale-[1.02] active:scale-[0.98]"
                >
                  <WhatsAppIcon className="size-5 shrink-0" />
                  <span>Open WhatsApp &amp; Send Handshake</span>
                  <ExternalLink className="size-4 shrink-0 opacity-80" />
                </a>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyCode}
                  className="w-full sm:w-auto font-bold text-xs gap-1.5 h-auto py-4 px-5 border-foreground/20"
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
              <div className="p-4 rounded-xl border border-foreground/15 bg-muted/40 max-w-sm mx-auto flex items-center justify-between">
                <div className="text-left">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                    Your One-Time Code
                  </span>
                  <span className="font-mono font-black text-2xl tracking-widest text-foreground">
                    {activeVerification.code}
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground text-right">
                  <span>Cryptographic Proof</span>
                  <br />
                  <span>Expires in 10 min</span>
                </div>
              </div>

              {/* Desktop QR Code Toggle */}
              {activeVerification.qrDataUrl && (
                <div className="pt-3 border-t border-foreground/10 space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowQrCode((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                  >
                    <QrCode className="size-4" />
                    <span>{showQrCode ? 'Hide QR Code' : 'On desktop? Scan QR Code with your phone camera'}</span>
                  </button>

                  {showQrCode && (
                    <div className="p-4 rounded-xl border border-foreground/15 bg-card inline-block text-center space-y-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activeVerification.qrDataUrl}
                        alt="Scan QR code with your mobile camera to open WhatsApp verification"
                        className="size-44 mx-auto rounded-lg shadow-sm"
                      />
                      <p className="text-[11px] text-muted-foreground max-w-xs">
                        Point your mobile camera or WhatsApp Web scanner at this code to open the pre-filled verification message.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Waiting Radar Pulse & Cancel Button */}
            <div className="p-4 rounded-xl border border-foreground/10 bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <span className="relative flex size-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full size-2.5 bg-emerald-500" />
                </span>
                <span className="font-medium text-foreground">Listening for your WhatsApp message in real-time...</span>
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
            STATE 3: VERIFIED & CONNECTED (Sleek Connected Card, Quotas, Usage)
        ========================================================================= */}
        {flowState === 'verified' && (
          <div className="p-6 space-y-6">
            {/* Connected Status Hero Banner */}
            <div className="p-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 uppercase tracking-wider">
                  <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                  WhatsApp Assistant Linked &amp; Active
                </span>
                <div className="font-mono text-xl font-black text-foreground flex items-center gap-2.5">
                  <Phone className="size-5 text-emerald-600 dark:text-emerald-400" />
                  <span>{maskedPhone || 'Connected'}</span>
                </div>
                <p className="text-xs text-muted-foreground">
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

            {/* Quota Progress Meter */}
            <div className="p-5 rounded-xl border border-foreground/15 bg-background shadow-sm space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground flex items-center gap-2">
                  <Mic className="size-4 text-brand" />
                  Voice Deal Extraction Quota
                  {isOwner ? (
                    <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold border border-amber-500/20">
                      👑 Owner Superuser (Unlimited)
                    </span>
                  ) : (
                    <span className="text-muted-foreground font-normal">({planName} Plan)</span>
                  )}
                </span>
                <span className="font-mono font-bold text-foreground">
                  {isOwner ? `${usedThisMonth} logged (Unlimited)` : `${usedThisMonth} / ${monthlyQuota} used this month`}
                </span>
              </div>

              {/* Progress bar */}
              <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-brand rounded-full transition-all duration-300"
                  style={{
                    width: isOwner
                      ? '100%'
                      : `${Math.min(100, Math.round((usedThisMonth / (monthlyQuota || 1)) * 100))}%`,
                  }}
                />
              </div>

              {!isOwner && monthlyQuota === 0 && (
                <div className="p-3 rounded-lg bg-brand-tint/20 dark:bg-brand/10 border border-brand/30 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    Voice note deal extraction requires Basic (10/mo) or Pro (Unlimited) plan.
                  </span>
                  <Link
                    href="/#pricing"
                    className="font-bold text-brand hover:underline inline-flex items-center gap-1"
                  >
                    Upgrade Plan &rarr;
                  </Link>
                </div>
              )}
            </div>

            {/* Instructions: How to Log Brand Deals */}
            <div className="p-5 rounded-xl border border-brand/30 bg-brand-tint/20 dark:bg-brand/10 space-y-3">
              <span className="text-xs font-bold text-brand-dark dark:text-brand flex items-center gap-1.5 uppercase tracking-wider">
                <Sparkles className="size-4" />
                How to Log Brand Deals with Audio Voice Notes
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
          <div className="p-8 text-center space-y-4 max-w-md mx-auto">
            <div className="size-14 rounded-full bg-destructive/15 text-destructive flex items-center justify-center mx-auto">
              <AlertCircle className="size-7" />
            </div>

            <div className="space-y-1.5">
              <h3 className="font-display font-black text-lg text-foreground">
                Verification Expired or Incomplete
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Verification codes are valid for 10 minutes and require an exact match from the sender&apos;s phone. Please start a fresh handshake session.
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
              className="font-bold text-xs gap-2 shadow-hard-orange"
            >
              <RotateCcw className="size-4" />
              <span>Start Fresh Handshake</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
