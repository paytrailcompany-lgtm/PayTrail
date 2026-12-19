import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ShieldAlert,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
  CheckCheck,
  FileText,
  Eye,
} from 'lucide-react';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { LandingFooter } from '@/components/landing/landing-footer';
import { DEMO_SAMPLE_DEALS, computeDemoDashboardSummary } from '@/lib/demo-sample-data';
import { formatINR, cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Interactive Demo (Read-Only Sandbox) | PayTrail',
  description:
    'Explore PayTrail with sample Indian creator brand deals. Read-only sandbox — no real emails or WhatsApp messages are ever sent.',
};

export default function DemoPage() {
  const summary = computeDemoDashboardSummary(DEMO_SAMPLE_DEALS);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <LandingNavbar />

      <main className="flex-1 py-10 md:py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-8">
          {/* Read-only Sandbox Notice */}
          <div className="rounded-xl border-2 border-amber-500/50 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
              <Eye className="size-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
              <div>
                <strong>Read-only sandbox demo:</strong> All brands, deals, and amounts below are fictional sample records. No emails or WhatsApp messages are ever sent from this page.
              </div>
            </div>
            <Link
              href="/signup"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'sm' }),
                'font-bold shrink-0 gap-1.5'
              )}
            >
              Start free account
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight text-foreground">
              Creator Command Center (Demo)
            </h1>
            <p className="text-sm text-muted-foreground">
              Every KPI card below is calculated directly from the {summary.totalDeals} sample deals shown in the ledger.
            </p>
          </div>

          {/* Reconciled KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border-2 border-foreground bg-card p-5 shadow-hard">
              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Total Outstanding
              </div>
              <div className="font-display text-3xl font-black text-foreground mt-1">
                {formatINR(summary.outstandingPaise)}
              </div>
              <div className="text-xs text-muted-foreground font-mono mt-1">
                {summary.pendingCount + summary.overdueCount} unpaid deals
              </div>
            </div>

            <div className="rounded-2xl border-2 border-foreground bg-card p-5 shadow-hard">
              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <TrendingUp className="size-3.5 text-emerald-600" />
                Collected
              </div>
              <div className="font-display text-3xl font-black text-emerald-600 mt-1">
                {formatINR(summary.collectedPaise)}
              </div>
              <div className="text-xs text-emerald-700 dark:text-emerald-400 font-mono mt-1">
                Direct UPI / NEFT settlement
              </div>
            </div>

            <div className="rounded-2xl border-2 border-foreground bg-card p-5 shadow-hard">
              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <AlertTriangle className="size-3.5 text-destructive" />
                Overdue
              </div>
              <div className="font-display text-3xl font-black text-destructive mt-1">
                {formatINR(summary.overduePaise)}
              </div>
              <div className="text-xs text-destructive font-mono mt-1">
                {summary.overdueCount} deal overdue
              </div>
            </div>
          </div>

          {/* Sample Deals Ledger */}
          <div className="rounded-2xl border-2 border-foreground bg-card shadow-hard overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
              <h2 className="font-display font-bold text-sm text-foreground">
                Sample Brand Deals ({summary.totalDeals} shown)
              </h2>
              <span className="font-mono text-xs text-muted-foreground">Read-only preview</span>
            </div>

            <div className="divide-y divide-border">
              {DEMO_SAMPLE_DEALS.map((deal) => (
                <div
                  key={deal.id}
                  className={cn(
                    'p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                    deal.status === 'overdue' && 'bg-red-50/40 dark:bg-red-950/20'
                  )}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground">{deal.brandName}</span>
                      <span className="font-mono text-xs text-muted-foreground">{deal.code}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {deal.campaignTitle} &bull; {deal.deliverables}
                    </div>
                    <div className="text-xs font-mono text-muted-foreground flex items-center gap-1">
                      {deal.status === 'pending' && (
                        <CheckCheck className="size-3.5 text-emerald-600" />
                      )}
                      {deal.status === 'paid' && <FileText className="size-3.5 text-brand" />}
                      <span>{deal.heroLabel}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div
                        className={cn(
                          'font-display font-bold text-base',
                          deal.status === 'overdue' ? 'text-destructive' : 'text-foreground'
                        )}
                      >
                        {formatINR(deal.amountPaise)}
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {deal.statusNote}
                      </div>
                    </div>
                    {deal.status === 'paid' ? (
                      <span className="stamp-badge stamp-paid text-[10px] py-0.5 px-2.5">
                        PAID
                      </span>
                    ) : deal.status === 'overdue' ? (
                      <span className="stamp-badge stamp-overdue text-[10px] py-0.5 px-2.5">
                        OVERDUE
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded text-[11px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                        PENDING
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-secondary/40 p-4 text-xs text-muted-foreground flex items-start gap-2.5">
            <ShieldAlert className="size-4 text-brand shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Want to test generating a real PDF invoice right now without creating an account? Try the{' '}
              <Link href="/tools/invoice-generator" className="text-brand font-semibold hover:underline">
                Free Invoice Generator
              </Link>
              .
            </p>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
