import Link from 'next/link';
import {
  ArrowRight,
  Play,
  ShieldCheck,
  CheckCheck,
  FileText,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { InstallPayTrailButton } from '@/components/pwa/install-paytrail-button';
import { cn, formatINR } from '@/lib/utils';
import { DEMO_SAMPLE_DEALS, computeDemoDashboardSummary } from '@/lib/demo-sample-data';

export function HeroSection() {
  const summary = computeDemoDashboardSummary(DEMO_SAMPLE_DEALS);
  return (
    <section className="relative overflow-hidden pt-8 pb-12 md:pt-12 md:pb-16 border-b-2 border-foreground/15 bg-background">
      {/* Editorial backdrop glow: only black-to-orange gradient allowed */}
      <div className="absolute top-0 right-1/4 -z-10 w-96 h-96 bg-gradient-to-br from-brand/15 to-transparent blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column: Clear, Honest Headline & CTAs */}
          <div className="lg:col-span-6 space-y-5 text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-tint border border-brand/40 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
              <span className="size-2 rounded-full bg-brand" />
              Built for Indian Creators &amp; Agencies
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-foreground leading-[1.06]">
              Stop chasing brands for{' '}
              <span className="editorial-highlight">payments.</span>
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground max-w-xl leading-relaxed">
              Track sponsorships, create GST-ready invoices with UPI QR codes, and automate professional WhatsApp and email reminders. Get paid directly into your bank account.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                href="/signup"
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'lg' }),
                  'w-full sm:w-auto font-bold gap-2 text-base min-h-[48px] touch-manipulation'
                )}
              >
                Get started free
                <ArrowRight className="size-5" />
              </Link>
              <a
                href="#preview"
                className={cn(
                  buttonVariants({ variant: 'neo', size: 'lg' }),
                  'w-full sm:w-auto font-semibold text-base gap-2 min-h-[48px] touch-manipulation'
                )}
              >
                <Play className="size-4 fill-foreground" />
                View live demo
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-0.5">
              <InstallPayTrailButton
                source="hero"
                label="Install PayTrail"
                variant="outline"
                size="sm"
                className="border-foreground/20 hover:border-brand/50 bg-card/80 text-foreground"
              />
              <Link
                href="/install"
                className="text-xs font-mono text-muted-foreground hover:text-brand-dark underline underline-offset-4 transition-colors"
              >
                Windows, Android &amp; iPhone guide
              </Link>
            </div>

            <p className="text-xs sm:text-sm font-medium text-foreground/85 flex items-center gap-2 pt-1">
              <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
              Official WhatsApp Business Platform &bull; GST/TDS invoices &bull; Direct bank &amp; UPI settlement
            </p>
          </div>

          {/* Right Column: Compact Interactive-style Product Dashboard Snapshot */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border-2 border-foreground bg-card shadow-hard-lg overflow-hidden">
              <div className="px-4 py-2.5 border-b-2 border-foreground bg-secondary/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-red-400 border border-foreground/30" />
                  <span className="size-2.5 rounded-full bg-amber-400 border border-foreground/30" />
                  <span className="size-2.5 rounded-full bg-emerald-400 border border-foreground/30" />
                  <span className="ml-2 font-mono text-xs text-muted-foreground">
                    paytrail.online/dashboard
                  </span>
                </div>
                <span className="font-mono text-[11px] font-bold text-muted-foreground px-2 py-0.5 rounded bg-card border border-border">
                  Sample Preview
                </span>
              </div>

              <div className="p-4 sm:p-5 space-y-4 bg-secondary/20">
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  <div className="rounded-xl border border-foreground/20 bg-card p-2 sm:p-3 min-w-0">
                    <div className="text-[10px] sm:text-[11px] font-mono text-muted-foreground truncate">Outstanding</div>
                    <div className="font-display text-sm min-[400px]:text-base sm:text-xl font-black text-foreground mt-0.5 tabular-nums truncate">
                      {formatINR(summary.outstandingPaise)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-foreground/20 bg-card p-2 sm:p-3 min-w-0">
                    <div className="text-[10px] sm:text-[11px] font-mono text-muted-foreground flex items-center gap-1 truncate">
                      <TrendingUp className="size-3 text-emerald-600 shrink-0" />
                      <span className="truncate">Collected</span>
                    </div>
                    <div className="font-display text-sm min-[400px]:text-base sm:text-xl font-black text-emerald-600 mt-0.5 tabular-nums truncate">
                      {formatINR(summary.collectedPaise)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-foreground/20 bg-card p-2 sm:p-3 min-w-0">
                    <div className="text-[10px] sm:text-[11px] font-mono text-muted-foreground flex items-center gap-1 truncate">
                      <AlertTriangle className="size-3 text-destructive shrink-0" />
                      <span className="truncate">Overdue</span>
                    </div>
                    <div className="font-display text-sm min-[400px]:text-base sm:text-xl font-black text-destructive mt-0.5 tabular-nums truncate">
                      {formatINR(summary.overduePaise)}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border-2 border-foreground/20 bg-card divide-y divide-border overflow-hidden text-xs sm:text-[13px]">
                  {DEMO_SAMPLE_DEALS.map((deal) => (
                    <div
                      key={deal.id}
                      className={cn(
                        'px-3.5 py-2.5 flex items-center justify-between gap-2',
                        deal.status === 'overdue' && 'bg-red-50/40 dark:bg-red-950/20'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-foreground truncate">
                          {deal.brandName} &bull; {deal.campaignTitle}
                        </div>
                        <div className="text-xs text-muted-foreground font-mono flex items-center gap-1">
                          {deal.status === 'pending' && (
                            <CheckCheck className="size-3 text-emerald-600 shrink-0" />
                          )}
                          {deal.status === 'paid' && (
                            <FileText className="size-3 text-brand shrink-0" />
                          )}
                          <span className="truncate">{deal.heroLabel}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={cn(
                            'font-display font-bold',
                            deal.status === 'overdue' ? 'text-destructive' : 'text-foreground'
                          )}
                        >
                          {formatINR(deal.amountPaise)}
                        </span>
                        {deal.status === 'paid' ? (
                          <span className="stamp-badge stamp-paid text-[10px] py-0.5 px-2">
                            {deal.badgeLabel}
                          </span>
                        ) : deal.status === 'overdue' ? (
                          <span className="stamp-badge stamp-overdue text-[10px] py-0.5 px-2">
                            {deal.badgeLabel}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                            {deal.badgeLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
