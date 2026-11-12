'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useActionState } from 'react';
import { requestPasswordResetAction } from '../actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [state, formAction, isPending] = useActionState(requestPasswordResetAction, null);

  return (
    <div className="min-h-dvh flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8 bg-background text-foreground relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle variant="dropdown" />
      </div>
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" className="flex flex-col items-center justify-center gap-2 mb-6 group">
          <div className="size-14 rounded-2xl bg-white border-2 border-foreground shadow-hard flex items-center justify-center p-1 overflow-hidden">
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

        <Card className="border-border shadow-sm">
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-xl font-semibold tracking-tight">
              Reset your password
            </CardTitle>
            <CardDescription>
              Enter your email address and we will send you a secure reset link if an account exists.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {state?.error && (
              <Alert variant="destructive">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}

            {state?.success ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-700 dark:text-emerald-300 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Check your inbox</span>
                </div>
                <p className="text-xs leading-relaxed">
                  If a matching account is registered, a password recovery link has been dispatched. The link expires shortly and can only be used once.
                </p>
              </div>
            ) : (
              <form action={formAction} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-medium">
                    Email address
                  </Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="name@domain.com"
                    className="h-11 md:h-10 text-base md:text-sm"
                  />
                  {state?.fieldErrors?.email && (
                    <p className="text-xs text-red-600 dark:text-red-400">
                      {state.fieldErrors.email[0]}
                    </p>
                  )}
                </div>

                <Button type="submit" disabled={isPending} className="w-full h-11 md:h-10">
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending reset link...
                    </>
                  ) : (
                    <>
                      Send reset link
                      <ArrowRight className="ml-1.5 h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            )}

            <div className="pt-2 text-center text-xs">
              <Link
                href="/login"
                className="inline-flex items-center gap-1 font-medium text-zinc-600 dark:text-zinc-300 hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
