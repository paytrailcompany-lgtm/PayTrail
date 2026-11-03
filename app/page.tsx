import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { StatusBadge } from '@/components/shared/status-badge';
import {
  ArrowRight,
  ShieldCheck,
  Zap,
  Clock,
  Receipt,
  FileCheck2,
} from 'lucide-react';

export const metadata = {
  title: 'PayTrail | Never chase a brand for money again',
  description:
    'SaaS for Indian creators and influencers to log deals, generate GST-ready invoices, track milestone payments, and automate follow-ups.',
};

export default async function HomePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('onboarding_completed')
      .eq('id', user.id)
      .single();

    if (!profile || !profile.onboarding_completed) {
      redirect('/onboarding');
    }
    redirect('/dashboard');
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col">
      {/* Top Header */}
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-zinc-900 dark:bg-white flex items-center justify-center text-white dark:text-zinc-900 font-bold text-base shadow-xs">
              P
            </div>
            <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              PayTrail
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 px-3 py-1.5"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center text-xs font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 px-3.5 py-2 rounded-md shadow-xs transition-colors"
            >
              Get started
              <ArrowRight className="ml-1.5 size-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col justify-center">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
            <Zap className="size-3.5 text-zinc-600 dark:text-zinc-400" />
            <span>Built exclusively for Indian Creators & Influencers</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 leading-[1.1]">
            Never chase a brand <br className="hidden sm:block" />
            for money again.
          </h1>

          <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto leading-relaxed">
            Log deals, split payments into milestones, generate GST-compliant invoices with instant UPI QR codes, and automate follow-ups to finance contacts before payments go overdue.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              href="/signup"
              className="w-full sm:w-auto inline-flex items-center justify-center text-sm font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 h-11 px-6 rounded-md shadow-xs transition-colors"
            >
              Start free today
              <ArrowRight className="ml-2 size-4" />
            </Link>
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center text-sm font-medium bg-white text-zinc-900 border border-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800 h-11 px-6 rounded-md shadow-xs transition-colors"
            >
              Sign in to your account
            </Link>
          </div>

          {/* Interactive Feature Pills */}
          <div className="pt-12 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
            <div className="p-4 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5 shadow-xs">
              <Receipt className="size-4 text-zinc-700 dark:text-zinc-300" />
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">GST-Ready Invoices</div>
              <div className="text-[11px] text-zinc-500">Auto-calculated 18% GST & 10% TDS (Sec 194J)</div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5 shadow-xs">
              <Clock className="size-4 text-zinc-700 dark:text-zinc-300" />
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Milestone Splitting</div>
              <div className="text-[11px] text-zinc-500">Advance, on-posting, and completion due dates</div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5 shadow-xs">
              <FileCheck2 className="size-4 text-zinc-700 dark:text-zinc-300" />
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Automated Follow-ups</div>
              <div className="text-[11px] text-zinc-500">Scheduled reminders sent directly to finance contacts</div>
            </div>

            <div className="p-4 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5 shadow-xs">
              <ShieldCheck className="size-4 text-zinc-700 dark:text-zinc-300" />
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Brand Score (Coming)</div>
              <div className="text-[11px] text-zinc-500">Creator-powered payment reliability ratings</div>
            </div>
          </div>

          {/* Status badge showcase (from prompt design requirements) */}
          <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-center gap-2">
            <span className="text-[11px] text-zinc-400 mr-2 font-medium">Status Engine:</span>
            <StatusBadge status="draft" />
            <StatusBadge status="sent" />
            <StatusBadge status="pending" />
            <StatusBadge status="partially_paid" />
            <StatusBadge status="overdue" />
            <StatusBadge status="paid" />
            <StatusBadge status="disputed" />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-6 text-center text-xs text-zinc-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>&copy; {new Date().getFullYear()} PayTrail Technologies. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:underline">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:underline">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
