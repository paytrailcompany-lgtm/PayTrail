'use client';

import * as React from 'react';
import { useState } from 'react';
import Link from 'next/link';
import {
  submitExternalDataRequestAction,
  verifyExternalDataRequestOtpAction,
  type ExternalRequestType,
  type ExternalRequestResult,
} from '@/lib/dpdp/external-requests';
import { TurnstileWidget } from '@/components/get-paid/turnstile-widget';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Shield,
  Ban,
  Download,
  Trash2,
  Edit3,
  UserX,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Lock,
  ArrowRight,
} from 'lucide-react';

const REQUEST_TYPES: {
  id: ExternalRequestType;
  title: string;
  badge: string;
  description: string;
  icon: React.ElementType;
}[] = [
  {
    id: 'stop_contact',
    title: 'Stop Reminders & Global Opt-Out',
    badge: 'Immediate Suppression',
    description:
      'Prevent all future reminder emails and WhatsApp messages from any creator using PayTrail.',
    icon: Ban,
  },
  {
    id: 'erasure',
    title: 'Right to Erasure (Delete Data)',
    badge: 'Section 12(3)',
    description:
      'Erase your personal contact details from all brand registries and suppress future messages.',
    icon: Trash2,
  },
  {
    id: 'access',
    title: 'Right of Access (Information Summary)',
    badge: 'Section 11(1)',
    description:
      'Verify whether your contact information is stored on PayTrail and view purpose of processing.',
    icon: Download,
  },
  {
    id: 'correction',
    title: 'Right to Correction',
    badge: 'Section 12(1)',
    description:
      'Request correction or updating of inaccurate contact or organizational details.',
    icon: Edit3,
  },
  {
    id: 'report_underage',
    title: 'Report Underage Account (Under 18)',
    badge: 'Section 9 Child Protection',
    description:
      'Report an account suspected of belonging to an individual under 18 for urgent review and statutory erasure.',
    icon: UserX,
  },
];

export function DataRequestClient() {
  const [step, setStep] = useState<'form' | 'verify' | 'result'>('form');
  const [selectedType, setSelectedType] = useState<ExternalRequestType>('stop_contact');
  const [identifier, setIdentifier] = useState('');
  const [details, setDetails] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Verification step state
  const [requestId, setRequestId] = useState('');
  const [requestNumber, setRequestNumber] = useState('');
  const [maskedIdentifier, setMaskedIdentifier] = useState('');
  const [otp, setOtp] = useState('');

  // Result state
  const [resultData, setResultData] = useState<ExternalRequestResult | null>(null);

  const handleInitialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData();
    formData.append('requestType', selectedType);
    formData.append('identifier', identifier);
    formData.append('details', details);
    formData.append('turnstileToken', turnstileToken);

    const res = await submitExternalDataRequestAction(formData);
    setIsSubmitting(false);

    if (res.error) {
      setError(res.error);
    } else if (res.success && res.requestId) {
      setRequestId(res.requestId);
      setRequestNumber(res.requestNumber || '');
      setMaskedIdentifier(res.maskedIdentifier || '');
      setStep('verify');
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData();
    formData.append('requestId', requestId);
    formData.append('otp', otp);

    const res = await verifyExternalDataRequestOtpAction(formData);
    setIsSubmitting(false);

    if (res.error) {
      setError(res.error);
    } else if (res.success) {
      setResultData(res);
      setStep('result');
    }
  };

  return (
    <div className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xs overflow-hidden">
      {/* Header Banner */}
      <div className="px-6 py-5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Shield className="size-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Data Subject Privacy Desk
            </h2>
            <p className="text-[11px] text-zinc-500">
              Designed to support Digital Personal Data Protection Act, 2023
            </p>
          </div>
        </div>
        <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
          Non-User Rights Portal
        </span>
      </div>

      <div className="p-6">
        {error && (
          <Alert variant="destructive" className="mb-5 py-2.5 text-xs">
            <AlertTriangle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* STEP 1: INITIAL REQUEST FORM */}
        {step === 'form' && (
          <form onSubmit={handleInitialSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                1. Select the privacy action you wish to exercise
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {REQUEST_TYPES.map((rt) => {
                  const Icon = rt.icon;
                  const isSelected = selectedType === rt.id;
                  return (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => setSelectedType(rt.id)}
                      className={`p-3 rounded-lg border text-left transition-all ${
                        isSelected
                          ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-950/80 ring-1 ring-zinc-900 dark:ring-zinc-100'
                          : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5 font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                          <Icon className="size-3.5 text-zinc-600 dark:text-zinc-400" />
                          <span>{rt.title}</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-zinc-500 leading-relaxed">
                        {rt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req-identifier" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                2. Your Business Email Address or WhatsApp Phone Number <span className="text-red-500">*</span>
              </Label>
              <Input
                id="req-identifier"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. accounts@brand.com or +91 9876543210"
                required
                className="h-10 text-xs"
              />
              <p className="text-[11px] text-zinc-500">
                We will send a 6-digit verification challenge to this contact before executing your request.
              </p>
            </div>

            {selectedType === 'correction' && (
              <div className="space-y-1.5">
                <Label htmlFor="req-details" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Correction Details <span className="text-red-500">*</span>
                </Label>
                <textarea
                  id="req-details"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Specify the outdated contact details and the correct updated values..."
                  rows={3}
                  required
                  className="w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-hidden focus:ring-1 focus:ring-zinc-400"
                />
              </div>
            )}

            {/* Turnstile Captcha Widget */}
            <div className="pt-1">
              <TurnstileWidget onVerify={(token) => setTurnstileToken(token)} />
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                disabled={isSubmitting || !identifier.trim()}
                className="w-full sm:w-auto min-h-10 text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-3.5 animate-spin" />
                    Submitting Challenge...
                  </>
                ) : (
                  <>
                    Proceed to Verification <ArrowRight className="ml-1.5 size-3.5" />
                  </>
                )}
              </Button>
            </div>
          </form>
        )}

        {/* STEP 2: OTP VERIFICATION CHALLENGE */}
        {step === 'verify' && (
          <form onSubmit={handleVerifySubmit} className="space-y-5">
            <div className="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                <Lock className="size-4 text-emerald-600 dark:text-emerald-400" />
                Ownership Verification Challenge
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                To prevent fraudulent opt-out or unauthorized data deletion, we have dispatched a 6-digit confirmation code to{' '}
                <strong className="text-zinc-900 dark:text-zinc-100 font-mono">{maskedIdentifier}</strong>.
              </p>
              <div className="text-[10px] text-zinc-400 font-mono pt-1">
                Session Reference: {requestNumber}
              </div>
            </div>

            <div className="space-y-1.5 max-w-xs">
              <Label htmlFor="req-otp" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Enter 6-Digit Verification Code <span className="text-red-500">*</span>
              </Label>
              <Input
                id="req-otp"
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="123456"
                required
                className="h-10 text-center text-sm font-mono tracking-widest"
              />
            </div>

            <div className="pt-2 flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep('form')}
                className="text-xs"
              >
                Back
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || otp.length !== 6}
                size="sm"
                className="text-xs bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  'Confirm & Execute Request'
                )}
              </Button>
            </div>
          </form>
        )}

        {/* STEP 3: RESULT & CONFIRMATION */}
        {step === 'result' && resultData && (
          <div className="space-y-5 text-center sm:text-left">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="size-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  Request Completed Successfully
                </h3>
                <p className="text-[11px] text-zinc-500 font-mono">
                  Ticket Reference: {resultData.requestNumber}
                </p>
              </div>
            </div>

            <div className="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 text-xs space-y-2">
              <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                Action Taken
              </div>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {resultData.actionTaken}
              </p>

              {resultData.summary && (
                <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5 text-[11px]">
                  <div className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Data Processing Summary:
                  </div>
                  <div>Category: {String(resultData.summary.category)}</div>
                  <div>Purpose: {String(resultData.summary.purpose)}</div>
                  <div>Retention: {String(resultData.summary.retentionPolicy)}</div>
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setStep('form');
                  setIdentifier('');
                  setDetails('');
                  setOtp('');
                  setResultData(null);
                }}
                className="text-xs"
              >
                Submit Another Request
              </Button>
              <Link
                href="/privacy"
                className={buttonVariants({
                  size: 'sm',
                  className: 'text-xs bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900',
                })}
              >
                View Public Privacy Notice
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
