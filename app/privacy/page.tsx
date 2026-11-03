import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy | PayTrail',
  description: 'Privacy policy and data protection disclosure for PayTrail platform.',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          href="/"
          className="inline-flex items-center text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="mr-1.5 size-3.5" />
          Back to PayTrail
        </Link>

        {/* Legal Review Banner */}
        <Alert className="border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40">
          <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
          <AlertTitle className="text-sm font-semibold text-amber-900 dark:text-amber-200">
            Pending Formal Legal Review
          </AlertTitle>
          <AlertDescription className="text-xs text-amber-800 dark:text-amber-300 mt-1">
            This privacy policy placeholder is drafted under the Digital Personal Data Protection (DPDP) Act, 2023 principles and must be vetted by certified data privacy attorneys prior to production deployment.
          </AlertDescription>
        </Alert>

        <div className="bg-white dark:bg-zinc-900 p-8 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Privacy Policy
          </h1>
          <p className="text-xs text-zinc-400">Last updated: November 2026</p>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">1. Data We Collect</h2>
            <p>
              We collect creator profile identifiers (name, creator handle, business address), tax identifiers (PAN and GSTIN where applicable), and financial settlement endpoints (UPI IDs and bank account numbers) solely to construct legally compliant invoices and facilitate commercial tracking.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">2. Row Level Security & Isolation</h2>
            <p>
              All sensitive profile data, deal contract amounts, and contact information are strictly isolated at the database level using PostgreSQL Row Level Security (RLS). Other users of the platform cannot access, query, or infer your deal terms or financial data.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">3. Non-Disclosure & Security</h2>
            <p>
              PAN numbers and banking credentials are never logged to observability services, serialized in error traces, or transferred to third parties for marketing.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

