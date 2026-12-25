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
    <section className="relative overflow-x-clip overflow-y-visible pt-12 pb-16 md:pt-16 md:pb-20 lg:pt-20 lg:pb-24 border-b border-foreground/15 bg-background">
      {/* Subtle full-bleed grid backdrop fading outward (black/orange only) */}
      <div aria-hidden="true" className="landing-grid-bg absolute inset-0 pointer-events-none" />
      <div
        aria-hidden="true"
        className="landing-orange-glow absolute -top-24 right-[8%] w-[52rem] h-[44rem] pointer-events-none"
      />

      <div className="landing-container relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 xl:gap-16 items-center">
          {/* Left Column (5 cols): Editorial Headline, 2 Primary CTAs & Subtle Install Link Row */}
          <div className="lg:col-span-5 space-y-6 text-left min-w-0">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-tint border border-brand/40 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
              <span className="size-2 rounded-full bg-brand shrink-0" />
              Built for Indian Creators &amp; Agencies
            </div>

            <h1 className="font-display landing-hero-title font-black tracking-tight text-foreground">
              Stop chasing brands for{' '}
              <span className="editorial-highlight">payments.</span>
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground max-w-[60ch] leading-relaxed">
              Track sponsorships, create GST-ready invoices with UPI QR codes, and automate professional WhatsApp and email reminders. Get paid directly into your bank account.
            </p>

            {/* Primary + Secondary CTAs */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap xl:flex-nowrap items-stretch sm:items-center gap-3 pt-1">
              <Link
                href="/signup"
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'lg' }),
                  'w-full sm:w-auto font-bold gap-2 text-base min-h-[50px] px-5 xl:px-7 whitespace-nowrap touch-manipulation'
                )}
              >
                Get started free
                <ArrowRight className="size-5" />
              </Link>
              <a
                href="#preview"
                className={cn(
                  buttonVariants({ variant: 'neo', size: 'lg' }),
                  'w-full sm:w-auto font-semibold text-base gap-2 min-h-[50px] px-5 xl:px-7 whitespace-nowrap touch-manipulation'
                )}
              >
                <Play className="size-4 fill-foreground" />
                View live demo
              </a>
            </div>

            {/* Low-weight install link row */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
              <InstallPayTrailButton
                source="hero"
                label="Install PayTrail"
                variant="link"
                size="sm"
                className="h-auto min-h-0 p-0 text-sm font-medium text-muted-foreground hover:text-brand hover:no-underline underline underline-offset-4 decoration-border hover:decoration-brand"
              />
              <span aria-hidden="true" className="hidden sm:inline text-muted-foreground/50">
                &bull;
              </span>
              <Link
                href="/install"
                className="text-xs font-mono text-muted-foreground hover:text-brand underline underline-offset-4 transition-colors"
              >
                Windows, Android &amp; iPhone guide
              </Link>
            </div>

            {/* Single-line desktop trust row (3 concise icon items) */}
            <ul className="flex flex-col sm:flex-row sm:flex-wrap xl:flex-nowrap items-start sm:items-center gap-x-5 gap-y-2 pt-2 text-xs sm:text-[13px] font-medium text-muted-foreground xl:whitespace-nowrap">
              <li className="inline-flex items-center gap-1.5 shrink-0">
                <ShieldCheck className="size-4 text-emerald-500 shrink-0" />
                <span>Official WhatsApp Business</span>
              </li>
              <li className="inline-flex items-center gap-1.5 shrink-0">
                <FileText className="size-4 text-brand shrink-0" />
                <span>GST/TDS invoices</span>
              </li>
              <li className="inline-flex items-center gap-1.5 shrink-0">
                <CheckCheck className="size-4 text-emerald-500 shrink-0" />
                <span>Direct bank &amp; UPI</span>
              </li>
            </ul>
          </div>

          {/* Right Column (7 cols): Larger Commanding Dashboard Preview Card */}
          <div className="lg:col-span-7 relative min-w-0">
            <div
              aria-hidden="true"
              className="landing-orange-glow absolute -inset-10 sm:-inset-14 -z-10 pointer-events-none"
            />
            <div className="rounded-2xl border-2 border-foreground/90 bg-card shadow-hard-lg overflow-hidden xl:translate-x-3 2xl:translate-x-6">
              <div className="px-4 sm:px-6 py-3.5 border-b border-border bg-secondary/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="size-2.5 rounded-full bg-red-400/90 border border-foreground/20 shrink-0" />
                  <span className="size-2.5 rounded-full bg-amber-400/90 border border-foreground/20 shrink-0" />
                  <span className="size-2.5 rounded-full bg-emerald-400/90 border border-foreground/20 shrink-0" />
                  <span className="ml-2 font-mono text-xs text-muted-foreground truncate">
                    paytrail.online/dashboard
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-muted-foreground px-2.5 py-1 rounded-md bg-card border border-border shrink-0">
                  Sample Preview
                </span>
              </div>

              <div className="p-5 sm:p-6 lg:p-7 space-y-5 bg-secondary/25">
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                  <div className="rounded-xl border border-border bg-card p-3 sm:p-4 xl:p-5 min-w-0">
                    <div className="text-xs font-mono text-muted-foreground truncate">Outstanding</div>
                    <div className="font-display text-base sm:text-xl xl:text-2xl 2xl:text-3xl font-black text-foreground mt-1 tabular-nums whitespace-nowrap">
                      {formatINR(summary.outstandingPaise)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3 sm:p-4 xl:p-5 min-w-0">
                    <div className="text-xs font-mono text-muted-foreground flex items-center gap-1.5 truncate">
                      <TrendingUp className="size-3.5 text-emerald-500 shrink-0" />
                      <span className="truncate">Collected</span>
                    </div>
                    <div className="font-display text-base sm:text-xl xl:text-2xl 2xl:text-3xl font-black text-emerald-500 mt-1 tabular-nums whitespace-nowrap">
                      {formatINR(summary.collectedPaise)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3 sm:p-4 xl:p-5 min-w-0">
                    <div className="text-xs font-mono text-muted-foreground flex items-center gap-1.5 truncate">
                      <AlertTriangle className="size-3.5 text-destructive shrink-0" />
                      <span className="truncate">Overdue</span>
                    </div>
                    <div className="font-display text-base sm:text-xl xl:text-2xl 2xl:text-3xl font-black text-destructive mt-1 tabular-nums whitespace-nowrap">
                      {formatINR(summary.overduePaise)}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden text-sm">
                  {DEMO_SAMPLE_DEALS.map((deal) => (
                    <div
                      key={deal.id}
                      className={cn(
                        'px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3',
                        deal.status === 'overdue' && 'bg-red-50/40 dark:bg-red-950/20'
                      )}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-bold text-foreground text-sm sm:text-base truncate">
                          {deal.brandName} &bull; {deal.campaignTitle}
                        </div>
                        <div className="text-xs text-muted-foreground font-mono flex items-center gap-1.5">
                          {deal.status === 'pending' && (
                            <CheckCheck className="size-3.5 text-emerald-500 shrink-0" />
                          )}
                          {deal.status === 'paid' && (
                            <FileText className="size-3.5 text-brand shrink-0" />
                          )}
                          <span className="truncate">{deal.heroLabel}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={cn(
                            'font-display font-bold text-sm sm:text-base tabular-nums',
                            deal.status === 'overdue' ? 'text-destructive' : 'text-foreground'
                          )}
                        >
                          {formatINR(deal.amountPaise)}
                        </span>
                        {deal.status === 'paid' ? (
                          <span className="stamp-badge stamp-paid text-xs py-0.5 px-2.5">
                            {deal.badgeLabel}
                          </span>
                        ) : deal.status === 'overdue' ? (
                          <span className="stamp-badge stamp-overdue text-xs py-0.5 px-2.5">
                            {deal.badgeLabel}
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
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
