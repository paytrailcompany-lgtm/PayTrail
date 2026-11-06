'use client';

import * as React from 'react';
import { useState, useTransition } from 'react';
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
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  sendWhatsAppVerificationCodeAction,
  confirmWhatsAppVerificationCodeAction,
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
  planName: string;
  monthlyQuota: number;
  usedThisMonth: number;
}

export function WhatsAppSettingsForm({
  initialAccount,
  planName,
  monthlyQuota,
  usedThisMonth,
}: WhatsAppSettingsFormProps) {
  const [isPending, startTransition] = useTransition();

  const [step, setStep] = useState<'input_phone' | 'verify_code'>(
    initialAccount?.is_verified ? 'input_phone' : 'input_phone'
  );
  const [phone, setPhone] = useState(initialAccount?.phone || '+91 ');
  const [code, setCode] = useState('');
  const [consent, setConsent] = useState(false);
  const [simulatedCode, setSimulatedCode] = useState<string | null>(null);

  const [status, setStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  const isLinked = initialAccount?.is_verified;

  const handleSendCode = (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ type: 'idle' });

    startTransition(async () => {
      const res = await sendWhatsAppVerificationCodeAction({ phone: phone.trim() });
      if (res.error) {
        setStatus({ type: 'error', message: res.error });
      } else {
        setStep('verify_code');
        if (res.simulatedCode) {
          setSimulatedCode(res.simulatedCode);
        }
        setStatus({
          type: 'success',
          message: '6-digit verification code dispatched to your WhatsApp!',
        });
      }
    });
  };

  const handleConfirmCode = (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ type: 'idle' });

    startTransition(async () => {
      const res = await confirmWhatsAppVerificationCodeAction({
        phone: phone.trim(),
        code: code.trim(),
        consent,
      });

      if (res.error) {
        setStatus({ type: 'error', message: res.error });
      } else {
        setStatus({
          type: 'success',
          message: 'WhatsApp account successfully connected to PayTrail!',
        });
        setSimulatedCode(null);
      }
    });
  };

  const handleUnlink = () => {
    if (!confirm('Are you sure you want to disconnect this WhatsApp number?')) return;

    startTransition(async () => {
      const res = await unlinkWhatsAppAccountAction();
      if (res.error) {
        setStatus({ type: 'error', message: res.error });
      } else {
        setStatus({
          type: 'success',
          message: 'WhatsApp number disconnected.',
        });
        setStep('input_phone');
        setPhone('+91 ');
        setCode('');
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Status Notifications */}
      {status.message && (
        <div
          className={cn(
            'p-4 rounded-xl border flex items-center gap-2.5 text-sm font-medium',
            status.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
              : 'bg-destructive/10 border-destructive/30 text-destructive'
          )}
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="size-5 shrink-0" />
          ) : (
            <AlertCircle className="size-5 shrink-0" />
          )}
          <span>{status.message}</span>
        </div>
      )}

      {/* Main Account Card */}
      <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-soft space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-foreground/10">
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <MessageSquare className="size-6" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-foreground">
                WhatsApp Cloud Assistant
              </h2>
              <p className="text-xs text-muted-foreground">
                Log brand deals by sending voice notes or text briefs to PayTrail.
              </p>
            </div>
          </div>

          <span
            className={cn(
              'text-xs font-mono font-bold px-2.5 py-1 rounded-full border',
              isLinked
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                : 'bg-muted text-muted-foreground border-foreground/15'
            )}
          >
            {isLinked ? 'Connected' : 'Not Linked'}
          </span>
        </div>

        {/* State A: Verified & Connected Account */}
        {isLinked ? (
          <div className="space-y-6">
            <div className="p-4 rounded-xl border border-foreground/15 bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Connected Phone</span>
                <div className="font-mono text-base font-bold text-foreground flex items-center gap-2">
                  <Phone className="size-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{initialAccount?.phone}</span>
                </div>
                {initialAccount?.consent_given_at && (
                  <p className="text-[11px] text-muted-foreground">
                    Consent verified on {new Date(initialAccount.consent_given_at).toLocaleDateString()}
                  </p>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleUnlink}
                disabled={isPending}
                className="text-xs font-semibold text-destructive hover:bg-destructive/10 border-destructive/30 self-start sm:self-auto gap-1.5"
              >
                <Trash2 className="size-3.5" />
                Disconnect
              </Button>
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
                  Voice note extraction requires Basic or Pro plan.{' '}
                  <Link href="/#pricing" className="underline font-bold">
                    Upgrade here &rarr;
                  </Link>
                </p>
              )}
            </div>

            {/* How to use */}
            <div className="p-4 rounded-xl border border-brand/30 bg-brand-tint/20 dark:bg-brand/10 space-y-3">
              <span className="text-xs font-bold text-brand-dark dark:text-brand flex items-center gap-1.5">
                <Sparkles className="size-4" />
                How to Log Brand Deals on WhatsApp
              </span>

              <ol className="text-xs text-foreground/80 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Open your WhatsApp conversation with the PayTrail Assistant.
                </li>
                <li>
                  Send a voice note or message in <strong>Hindi, English, or Hinglish</strong> (e.g.{' '}
                  <span className="font-mono text-[11px] bg-background/50 px-1 py-0.5 rounded">
                    &ldquo;Nykaa deal, 40000 rupees, 2 reels, net 30 days&rdquo;
                  </span>
                  ).
                </li>
                <li>
                  PayTrail AI extracts the fields and sends back a summary card. Tap{' '}
                  <strong>[Save Deal]</strong> to confirm.
                </li>
              </ol>
            </div>
          </div>
        ) : (
          /* State B: Unlinked Flow (Request Code -> Confirm Code) */
          <div>
            {step === 'input_phone' ? (
              <form onSubmit={handleSendCode} className="space-y-4 max-w-md">
                <div>
                  <label className="block text-xs font-semibold text-foreground/80 mb-1">
                    Your WhatsApp Phone Number *
                  </label>
                  <Input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="font-mono text-sm font-bold"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Include country code (+91 for India). We will send a 6-digit verification code.
                  </p>
                </div>

                <Button
                  type="submit"
                  variant="brand"
                  size="sm"
                  disabled={isPending}
                  className="font-bold gap-1.5 shadow-hard-orange"
                >
                  <Send className="size-3.5" />
                  {isPending ? 'Sending Code...' : 'Send Verification Code'}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleConfirmCode} className="space-y-4 max-w-md">
                {simulatedCode && (
                  <div className="p-3 rounded-lg bg-brand-tint/30 border border-brand/30 text-xs font-mono text-brand-dark dark:text-brand">
                    🧪 Local Dev Simulator: Your verification code is <strong>{simulatedCode}</strong>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-foreground/80 mb-1">
                    Enter 6-Digit Code sent to {phone} *
                  </label>
                  <Input
                    type="text"
                    required
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="123456"
                    className="font-mono text-lg font-bold tracking-widest text-center max-w-[200px]"
                  />
                </div>

                <div className="flex items-start gap-2.5 pt-2">
                  <input
                    type="checkbox"
                    id="waConsent"
                    required
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="size-4 mt-0.5 rounded border-input text-brand focus:ring-brand cursor-pointer"
                  />
                  <label htmlFor="waConsent" className="text-xs text-foreground/80 leading-relaxed cursor-pointer">
                    I consent to receiving WhatsApp notifications, deal verification messages, and automated summaries from PayTrail.
                  </label>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <Button
                    type="submit"
                    variant="brand"
                    size="sm"
                    disabled={isPending || !consent}
                    className="font-bold gap-1.5 shadow-hard-orange"
                  >
                    <CheckCircle2 className="size-3.5" />
                    {isPending ? 'Verifying...' : 'Verify & Connect WhatsApp'}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setStep('input_phone')}
                    className="text-xs font-semibold"
                  >
                    Change Phone
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
