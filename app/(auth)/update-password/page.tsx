'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useActionState } from 'react';
import { updatePasswordAction } from '../actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { ArrowRight, Loader2 } from 'lucide-react';

export default function UpdatePasswordPage() {
  const [state, formAction, isPending] = useActionState(updatePasswordAction, null);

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
              Set a new password
            </CardTitle>
            <CardDescription>
              Use at least 8 characters with an uppercase letter and a number.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {state?.error && (
              <Alert variant="destructive">
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}

            <form action={formAction} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-medium">
                  New password
                </Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  placeholder="••••••••"
                  className="h-11 md:h-10 text-base md:text-sm"
                />
                {state?.fieldErrors?.password && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {state.fieldErrors.password[0]}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword" className="text-xs font-medium">
                  Confirm new password
                </Label>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  placeholder="••••••••"
                  className="h-11 md:h-10 text-base md:text-sm"
                />
                {state?.fieldErrors?.confirmPassword && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {state.fieldErrors.confirmPassword[0]}
                  </p>
                )}
              </div>

              <Button type="submit" disabled={isPending} className="w-full h-11 md:h-10">
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Updating password...
                  </>
                ) : (
                  <>
                    Update password
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
