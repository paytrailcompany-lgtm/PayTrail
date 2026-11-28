import React from 'react';
import Link from 'next/link';
import { executeTokenOptOutAction } from '@/lib/dpdp/external-requests';
import { CheckCircle2, AlertTriangle, Shield, ArrowRight } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

interface OptOutPageProps {
  searchParams: Promise<{ token?: string }>;
}

export const metadata = {
  title: 'Unsubscribe from Reminders | PayTrail Privacy',
  description: '1-Click opt-out and reminder suppression under the Digital Personal Data Protection Act, 2023.',
  robots: 'noindex, nofollow',
};

export default async function OptOutPage({ searchParams }: OptOutPageProps) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col justify-center items-center px-4 py-12">
        <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8 shadow-xs text-center space-y-4">
          <div className="size-12 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="size-6" />
          </div>
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Missing Opt-Out Token
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            No secure opt-out token was found in the link. If you would like to stop automated reminders or exercise your data privacy rights, you can use our public request portal.
          </p>
          <div className="pt-2">
            <Link
              href="/data-request"
              className={buttonVariants({
                size: 'sm',
                className: 'w-full bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900',
              })}
            >
              Open Data Request Portal <ArrowRight className="size-3.5 ml-1.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const result = await executeTokenOptOutAction(token);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center gap-2 pb-4 border-b border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500">
          <Shield className="size-4 text-emerald-600 dark:text-emerald-400" />
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">PayTrail Privacy & Opt-Out</span>
          <span className="ml-auto text-[10px] bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded font-mono">
            DPDP Act, 2023
          </span>
        </div>

        {result.success ? (
          <div className="space-y-4 text-center">
            <div className="size-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="size-8" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
                You Are Unsubscribed
              </h1>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Automated payment reminders and notifications to{' '}
                <strong className="text-zinc-900 dark:text-zinc-100 font-mono">
                  {result.maskedIdentifier}
                </strong>{' '}
                have been permanently stopped.
              </p>
            </div>

            <div className="rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 text-left text-xs space-y-2">
              <div className="font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                <Shield className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                Global Suppression Safeguard
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Your email address has been added to our Global Suppression List in a privacy-preserving hashed format. No creator using PayTrail can dispatch automated reminder emails or WhatsApp messages to this address in the future.
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2">
              <Link
                href="/privacy"
                className={buttonVariants({ variant: 'outline', size: 'sm', className: 'w-full text-xs' })}
              >
                View Privacy Notice
              </Link>
              <Link
                href="/data-request"
                className={buttonVariants({
                  size: 'sm',
                  className: 'w-full text-xs bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900',
                })}
              >
                Manage Other Privacy Rights
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <div className="size-12 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="size-6" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Unable to Process Opt-Out
              </h1>
              <p className="text-xs text-red-600 dark:text-red-400">
                {result.error || 'The unsubscribe link is invalid or has expired.'}
              </p>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              You can still request immediate global suppression or exercise your statutory data privacy rights via our public request desk.
            </p>

            <div className="pt-2">
              <Link
                href="/data-request"
                className={buttonVariants({
                  size: 'sm',
                  className: 'w-full bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900',
                })}
              >
                Go to Data Request Desk
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
