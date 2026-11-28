'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useActionState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { signupAction } from '../actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { GoogleSignInButton } from '@/components/auth/google-button';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { ArrowRight, CheckCircle2, ShieldCheck, Loader2, Sparkles, Lock } from 'lucide-react';
import { PRICING_PLANS, normalizePlanId, type PlanId } from '@/lib/plans';
import { PlainNoticeSummary } from '@/components/dpdp/notice-summary';

function SignupForm() {
  const [state, formAction, isPending] = useActionState(signupAction, null);
  const searchParams = useSearchParams();
  const rawPlan = searchParams.get('plan') || 'free';
  const planId = normalizePlanId(rawPlan);
  const billing = searchParams.get('billing') === 'yearly' ? 'yearly' : 'monthly';
  const planInfo = PRICING_PLANS[planId];

  const isPlaceholderConfig =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

  return (
    <div className="min-h-dvh flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8 bg-background text-foreground relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle variant="dropdown" />
      </div>
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        {/* Brand Header */}
        <Link href="/" className="flex flex-col items-center justify-center gap-2 mb-6 group">
          <div className="size-14 rounded-2xl bg-white border-2 border-foreground shadow-hard flex items-center justify-center p-1 group-hover:-translate-y-0.5 transition-transform overflow-hidden">
            <Image
              src="/images/logo-mark.webp"
              alt="PayTrail Logo"
              width={48}
              height={48}
              priority
              className="w-full h-full object-contain"
            />
          </div>
          <span className="font-display text-2xl font-black tracking-tight text-foreground">
            PayTrail
          </span>
        </Link>

        {planId !== 'free' && (
          <div className="mb-4 p-3 rounded-xl border-2 border-brand/50 bg-brand-tint text-brand-dark flex items-center justify-between text-xs font-semibold shadow-xs">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-brand-dark" />
              <span>
                Selected: <strong>{planInfo.name} Plan</strong> (
                {billing === 'yearly' ? `${planInfo.priceYearlyFormatted}/yr` : `${planInfo.priceMonthlyFormatted}/mo`}
                )
              </span>
            </div>
            <Link href="/#pricing" className="text-[11px] underline font-medium">
              Change
            </Link>
          </div>
        )}

        <Card variant="neo" className="p-6">
          <CardHeader className="space-y-1 pb-4 p-0">
            <CardTitle className="text-xl font-bold font-display tracking-tight text-foreground">
              Create your creator account
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Never chase a brand for money again. Get started in under 2 minutes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-0 pt-4">
            {state?.success ? (
              <Alert className="border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/50 py-4">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <AlertTitle className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  Confirmation link sent
                </AlertTitle>
                <AlertDescription className="text-xs text-emerald-800 dark:text-emerald-300 mt-1">
                  We have sent a verification email to your address. Please check your inbox and click the confirmation link to begin onboarding.
                </AlertDescription>
              </Alert>
            ) : (
              <>
                {isPlaceholderConfig && (
                  <Alert className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300 py-2.5">
                    <AlertDescription className="text-xs leading-relaxed">
                      <strong>Configuration Required:</strong> Supabase keys are currently set to placeholders in <code className="font-mono text-[11px] bg-amber-100 dark:bg-amber-900 px-1 py-0.5 rounded">.env.local</code>. Connect your Supabase project URL and anon key to enable live creator registration.
                    </AlertDescription>
                  </Alert>
                )}

                {state?.error && (
                  <Alert variant="destructive" className="py-2.5">
                    <AlertDescription className="text-sm">{state.error}</AlertDescription>
                  </Alert>
                )}

                <GoogleSignInButton mode="signup" />

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground font-mono">
                      Or register with email
                    </span>
                  </div>
                </div>

                {/* DPDP Section 5 Pre-Collection Notice Summary */}
                <PlainNoticeSummary className="my-2" />

                <form action={formAction} className="space-y-4">
                  {/* Hidden inputs to pass selected plan and billing cycle */}
                  <input type="hidden" name="plan" value={planId} />
                  <input type="hidden" name="billing" value={billing} />

                  <div className="space-y-1.5">
                    <Label htmlFor="fullName" className="text-xs font-semibold text-foreground">
                      Legal full name
                    </Label>
                    <Input
                      id="fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      required
                      placeholder="e.g. Rohan Sharma"
                      className="h-11 md:h-10 text-base md:text-sm"
                    />
                    {state?.fieldErrors?.fullName && (
                      <p className="text-xs text-destructive">
                        {state.fieldErrors.fullName[0]}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="businessName" className="text-xs font-semibold text-foreground">
                      Creator / Business display name
                    </Label>
                    <Input
                      id="businessName"
                      name="businessName"
                      type="text"
                      required
                      placeholder="e.g. Rohan Studio / @rohancreates"
                      className="h-11 md:h-10 text-base md:text-sm"
                    />
                    {state?.fieldErrors?.businessName && (
                      <p className="text-xs text-destructive">
                        {state.fieldErrors.businessName[0]}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-xs font-semibold text-foreground">
                      Email address
                    </Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="creator@gmail.com"
                      className="h-11 md:h-10 text-base md:text-sm"
                    />
                    {state?.fieldErrors?.email && (
                      <p className="text-xs text-destructive">
                        {state.fieldErrors.email[0]}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="password" className="text-xs font-semibold text-foreground">
                      Password (min. 8 chars, 1 uppercase, 1 number)
                    </Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      required
                      placeholder="••••••••••••"
                      className="h-11 md:h-10 text-base md:text-sm"
                    />
                    {state?.fieldErrors?.password && (
                      <p className="text-xs text-destructive">
                        {state.fieldErrors.password[0]}
                      </p>
                    )}
                  </div>

                  {/* DPDP Act 2023: Unbundled Consents & Age Gating */}
                  <div className="space-y-3 pt-2 pb-1 border-t border-border">
                    {/* Mandatory: 18+ Age Gating (Section 9) */}
                    <div className="space-y-1">
                      <label htmlFor="isAdult" className="flex items-start gap-2 cursor-pointer text-xs leading-relaxed text-foreground select-none">
                        <input
                          id="isAdult"
                          name="isAdult"
                          type="checkbox"
                          required
                          className="mt-0.5 size-4 rounded border-2 border-foreground/40 text-brand focus:ring-brand accent-brand shrink-0 cursor-pointer"
                        />
                        <span>
                          <strong className="text-foreground">I am 18 years of age or older.</strong> I confirm I am legally competent to enter into contracts under the Indian Contract Act, 1872 and DPDP Act, 2023.
                        </span>
                      </label>
                      {state?.fieldErrors?.isAdult && (
                        <p className="text-xs text-destructive pl-6">
                          {state.fieldErrors.isAdult[0]}
                        </p>
                      )}
                    </div>

                    {/* Mandatory: Terms & Privacy Notice Acceptance (Section 5 & 6) */}
                    <div className="space-y-1">
                      <label htmlFor="acceptTermsAndPrivacy" className="flex items-start gap-2 cursor-pointer text-xs leading-relaxed text-foreground select-none">
                        <input
                          id="acceptTermsAndPrivacy"
                          name="acceptTermsAndPrivacy"
                          type="checkbox"
                          required
                          className="mt-0.5 size-4 rounded border-2 border-foreground/40 text-brand focus:ring-brand accent-brand shrink-0 cursor-pointer"
                        />
                        <span>
                          I have read the Plain-Language Notice Summary and accept the{' '}
                          <Link href="/terms" target="_blank" className="font-semibold text-foreground underline hover:text-brand">
                            Terms of Service
                          </Link>{' '}
                          and{' '}
                          <Link href="/privacy" target="_blank" className="font-semibold text-foreground underline hover:text-brand">
                            Privacy Notice
                          </Link>.
                        </span>
                      </label>
                      {state?.fieldErrors?.acceptTermsAndPrivacy && (
                        <p className="text-xs text-destructive pl-6">
                          {state.fieldErrors.acceptTermsAndPrivacy[0]}
                        </p>
                      )}
                    </div>

                    {/* Optional 1: WhatsApp Notifications (Never pre-ticked!) */}
                    <label htmlFor="optInWhatsApp" className="flex items-start gap-2 cursor-pointer text-xs leading-relaxed text-muted-foreground hover:text-foreground select-none">
                      <input
                        id="optInWhatsApp"
                        name="optInWhatsApp"
                        type="checkbox"
                        className="mt-0.5 size-4 rounded border-2 border-foreground/30 text-brand focus:ring-brand accent-brand shrink-0 cursor-pointer"
                      />
                      <span>
                        <span className="font-semibold text-foreground">(Optional)</span> Receive automated WhatsApp deal milestone alerts and voice-logging updates.
                      </span>
                    </label>

                    {/* Optional 2: Marketing Emails (Never pre-ticked!) */}
                    <label htmlFor="optInMarketing" className="flex items-start gap-2 cursor-pointer text-xs leading-relaxed text-muted-foreground hover:text-foreground select-none">
                      <input
                        id="optInMarketing"
                        name="optInMarketing"
                        type="checkbox"
                        className="mt-0.5 size-4 rounded border-2 border-foreground/30 text-brand focus:ring-brand accent-brand shrink-0 cursor-pointer"
                      />
                      <span>
                        <span className="font-semibold text-foreground">(Optional)</span> Receive occasional creator growth tips and product updates via email.
                      </span>
                    </label>
                  </div>

                  <Button
                    type="submit"
                    variant="brand"
                    disabled={isPending}
                    className="w-full h-11 text-sm font-bold gap-2"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Creating account...</span>
                      </>
                    ) : (
                      <>
                        <span>{planId === 'free' ? 'Create Free Account' : `Get Started with ${planInfo.name}`}</span>
                        <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                </form>
              </>
            )}

            <div className="pt-2 text-center text-xs text-muted-foreground border-t border-border">
              Already have an account?{' '}
              <Link
                href="/login"
                className="font-semibold text-foreground hover:underline"
              >
                Sign in here
              </Link>
            </div>
          </CardContent>
        </Card>

        <div className="mt-6 flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-emerald-600" />
            <span>Bank-grade 256-bit encryption</span>
          </div>
          <span>•</span>
          <span>Cancel anytime</span>
        </div>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <SignupForm />
    </Suspense>
  );
}
