'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useActionState } from 'react';
import { signupAction } from '../actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { GoogleSignInButton } from '@/components/auth/google-button';
import { ArrowRight, CheckCircle2, ShieldCheck, Loader2 } from 'lucide-react';

export default function SignupPage() {
  const [state, formAction, isPending] = useActionState(signupAction, null);
  const isPlaceholderConfig =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 bg-zinc-50 dark:bg-zinc-950">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        {/* Brand Header */}
        <Link href="/" className="flex flex-col items-center justify-center gap-2 mb-6 group">
          <div className="size-14 rounded-2xl bg-card border-2 border-foreground shadow-hard flex items-center justify-center p-2 group-hover:-translate-y-0.5 transition-transform overflow-hidden">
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

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs bg-white dark:bg-zinc-900">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Create your creator account
            </CardTitle>
            <CardDescription className="text-sm text-zinc-500 dark:text-zinc-400">
              Never chase a brand for money again. Get started in under 2 minutes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {state?.success ? (
              <Alert className="border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/50 py-4">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <AlertTitle className="text-sm font-medium text-emerald-900 dark:text-emerald-200">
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
                    <span className="w-full border-t border-zinc-200 dark:border-zinc-800" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white dark:bg-zinc-900 px-2 text-zinc-400">
                      Or register with email
                    </span>
                  </div>
                </div>

                <form action={formAction} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="fullName" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Legal full name
                    </Label>
                    <Input
                      id="fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      required
                      placeholder="e.g. Rohan Sharma"
                      className="h-10 text-sm"
                    />
                    {state?.fieldErrors?.fullName && (
                      <p className="text-xs text-red-600 dark:text-red-400">
                        {state.fieldErrors.fullName[0]}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="businessName" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Creator / Business display name
                    </Label>
                    <Input
                      id="businessName"
                      name="businessName"
                      type="text"
                      required
                      placeholder="e.g. Rohan Media & Productions"
                      className="h-10 text-sm"
                    />
                    {state?.fieldErrors?.businessName && (
                      <p className="text-xs text-red-600 dark:text-red-400">
                        {state.fieldErrors.businessName[0]}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Email address
                    </Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="rohan@creator.in"
                      className="h-10 text-sm"
                    />
                    {state?.fieldErrors?.email && (
                      <p className="text-xs text-red-600 dark:text-red-400">
                        {state.fieldErrors.email[0]}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="password" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Password
                    </Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      required
                      placeholder="Min. 8 characters, 1 uppercase, 1 digit"
                      className="h-10 text-sm"
                    />
                    {state?.fieldErrors?.password && (
                      <p className="text-xs text-red-600 dark:text-red-400">
                        {state.fieldErrors.password[0]}
                      </p>
                    )}
                  </div>

                  <p className="text-[11px] text-zinc-500 leading-normal">
                    By signing up, you agree to PayTrail&apos;s{' '}
                    <Link href="/terms" className="underline underline-offset-2 hover:text-zinc-800 dark:hover:text-zinc-300">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link href="/privacy" className="underline underline-offset-2 hover:text-zinc-800 dark:hover:text-zinc-300">
                      Privacy Policy
                    </Link>
                    .
                  </p>

                  <Button
                    type="submit"
                    disabled={isPending}
                    className="w-full h-10 font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 transition-colors"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating account...
                      </>
                    ) : (
                      <>
                        Get started free
                        <ArrowRight className="ml-1.5 h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>
              </>
            )}

            <div className="pt-2 text-center text-xs text-zinc-500 dark:text-zinc-400">
              Already have an account?{' '}
              <Link
                href="/login"
                className="font-medium text-zinc-900 dark:text-zinc-100 underline underline-offset-4 hover:text-zinc-700"
              >
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Security badge note */}
        <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-500" />
          <span>GST-ready & TDS compliant for Indian digital creators</span>
        </div>
      </div>
    </div>
  );
}

