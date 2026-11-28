import React from 'react';
import Link from 'next/link';
import { DataRequestClient } from '@/components/dpdp/data-request-client';
import { Shield, ArrowLeft } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

export const metadata = {
  title: 'Data Subject Privacy Request Desk | PayTrail',
  description:
    'Exercise your rights of access, correction, erasure, or stop automated communications under India\'s Digital Personal Data Protection Act, 2023.',
};

export default function DataRequestPage() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Navigation & Header */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'text-xs text-zinc-600 dark:text-zinc-400' })}
          >
            <ArrowLeft className="size-3.5 mr-1.5" /> Back to Home
          </Link>
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <Shield className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>DPDP Statutory Desk</span>
          </div>
        </div>

        <div className="space-y-2 text-center sm:text-left">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Data Subject Rights Desk
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            If you are a brand representative, finance manager, or recipient of a PayTrail reminder email or WhatsApp message, you can exercise your statutory data rights below.
          </p>
        </div>

        {/* Client Interactive Desk */}
        <DataRequestClient />

        {/* Legal Disclaimer Footer */}
        <div className="rounded-lg border border-amber-200 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 p-4 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed space-y-1">
          <div className="font-semibold">Statutory Privacy Assurance</div>
          <p>
            PayTrail Technologies is designed to support the Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025. In compliance with data protection principles, entering your details above does not subscribe you to any marketing or promotional list. To prevent privacy enumeration, requester identities are masked and verified before any action is executed.
          </p>
        </div>
      </div>
    </div>
  );
}
