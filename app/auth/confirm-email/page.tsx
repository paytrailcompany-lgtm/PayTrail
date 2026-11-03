import Link from 'next/link';
import Image from 'next/image';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MailCheck, ArrowRight, ShieldCheck } from 'lucide-react';

export const metadata = {
  title: 'Verify Your Email | PayTrail',
  description: 'Confirm your email address to access your PayTrail creator dashboard.',
};

export default function ConfirmEmailPage() {
  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#0A0A0A] flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2 group">
            <div className="relative size-10 rounded-xl overflow-hidden shadow-xs border border-zinc-200 dark:border-zinc-800 bg-white">
              <Image
                src="/images/logo.png"
                alt="PayTrail"
                fill
                className="object-cover group-hover:scale-105 transition-transform"
                priority
              />
            </div>
            <span className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Pay<span className="text-[#FF5A1F]">Trail</span>
            </span>
          </Link>
        </div>

        {/* Verification Notice Card */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto size-12 rounded-full bg-orange-100 dark:bg-orange-950/50 flex items-center justify-center text-[#FF5A1F] mb-3">
              <MailCheck className="size-6" />
            </div>
            <CardTitle className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
              Check your email
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500 max-w-xs mx-auto">
              We sent a verification link to your email address. Please click the link to confirm your account before accessing the dashboard.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-lg bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-zinc-800 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                <ShieldCheck className="size-4 text-emerald-600" />
                <span>Fintech-Grade Account Security</span>
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                To protect your bank details, tax credentials, and invoice records, creator accounts require verified email ownership.
              </p>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-3 pt-2">
            <Link
              href="/dashboard"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg py-2.5 px-4 text-xs font-semibold bg-[#FF5A1F] hover:bg-[#e04810] text-white transition-colors shadow-xs"
            >
              <span>I have confirmed my email</span>
              <ArrowRight className="size-4" />
            </Link>

            <div className="text-center">
              <Link
                href="/login"
                className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300 font-medium transition-colors"
              >
                Sign in with another account
              </Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
