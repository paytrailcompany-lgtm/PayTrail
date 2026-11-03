import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Terms of Service | PayTrail',
  description: 'Terms of service for PayTrail platform.',
};

export default function TermsPage() {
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
            This document is a foundational draft created for platform development. It must undergo formal review and customization by qualified legal counsel in India before public commercial launch.
          </AlertDescription>
        </Alert>

        <div className="bg-white dark:bg-zinc-900 p-8 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Terms of Service
          </h1>
          <p className="text-xs text-zinc-400">Last updated: November 2026</p>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">1. Acceptance of Terms</h2>
            <p>
              By accessing or using PayTrail (&quot;the Platform&quot;), you agree to be bound by these Terms of Service. PayTrail provides invoice generation, milestone payout tracking, and reminder scheduling for content creators, agencies, and brands.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">2. Tax Compliance & Financial Accuracy</h2>
            <p>
              PayTrail facilitates calculation of Goods and Services Tax (GST) and Tax Deducted at Source (TDS) under applicable provisions of the Indian Income-tax Act, 1961. Creators and businesses remain solely responsible for the accuracy of their GSTIN, PAN, and tax filings with the appropriate authorities.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">3. Brand Deals & Dispute Handling</h2>
            <p>
              PayTrail is a workflow and tracking tool and does not act as an escrow agent or commercial guarantor of brand contract obligations unless explicitly stated. Any contract disputes between creators and advertisers must be resolved directly.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

