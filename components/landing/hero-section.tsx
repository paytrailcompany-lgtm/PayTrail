import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Play, Zap, CheckCircle2, ShieldCheck, Sparkles, Building2 } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-12 pb-20 md:pt-16 md:pb-28 border-b-2 border-foreground/15 bg-background">
      {/* Editorial backdrop glow: only black-to-orange gradient allowed */}
      <div className="absolute top-0 right-1/4 -z-10 w-96 h-96 bg-gradient-to-br from-brand/15 to-transparent blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Bold Editorial Headline & CTAs */}
          <div className="lg:col-span-7 space-y-6 text-left">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-brand-tint border-2 border-foreground/20 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider shadow-xs">
              <span className="size-2 rounded-full bg-brand animate-ping" />
              Built Exclusively for Indian Creators & Agencies
            </div>

            <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-foreground leading-[1.05]">
              Get paid for every brand deal.{' '}
              <span className="editorial-highlight">Automatically.</span>
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground max-w-xl leading-relaxed">
              Log brand deals, issue GST-ready invoices with dynamic UPI QR codes, and let PayTrail send automated follow-ups on WhatsApp and email through your own verified business account.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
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
                href="#how-it-works"
                className={cn(
                  buttonVariants({ variant: 'neo', size: 'lg' }),
                  'w-full sm:w-auto font-semibold text-base gap-2 min-h-[48px] touch-manipulation'
                )}
              >
                <Play className="size-4 fill-foreground" />
                See how it works
              </a>
            </div>

            {/* Official Trust Line Requirement */}
            <div className="pt-6 border-t-2 border-foreground/10 space-y-4">
              <p className="text-xs sm:text-sm font-semibold text-foreground/90 flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
                Official WhatsApp Business reminders. GST-ready invoices. UPI payments.
              </p>

              {/* Honest Capability Highlights (No Fake Stats) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-xl border border-border bg-card/80 p-3 shadow-xs">
                  <div className="font-display text-base font-black text-foreground">
                    Official WABA
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                    Meta Business Platform
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-card/80 p-3 shadow-xs">
                  <div className="font-display text-base font-black text-brand-dark">
                    Auto Follow-ups
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                    WhatsApp & Email
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-card/80 p-3 shadow-xs">
                  <div className="font-display text-base font-black text-emerald-600">
                    Direct Payouts
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                    To Your Bank & UPI
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Hero Visual Artwork with Tactile Badges */}
          <div className="lg:col-span-5 relative">
            <div className="relative rounded-2xl border-2 border-foreground bg-card p-2.5 shadow-hard-lg overflow-hidden group">
              <div className="relative aspect-[16/11] sm:aspect-[4/3] w-full rounded-xl overflow-hidden bg-muted">
                <Image
                  src="/images/hero-creator.webp"
                  alt="Creator at studio desk celebrating received brand deal invoices and payments"
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 500px"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>

              {/* Floating Tactile Badges */}
              <div className="absolute top-3 right-3 sm:top-6 sm:right-6 stamp-badge stamp-paid text-[10px] sm:text-xs shadow-hard">
                PAYMENT RECEIVED
              </div>

              <div className="hidden sm:block absolute top-6 left-6 px-3 py-1.5 rounded-lg bg-card/95 border-2 border-foreground shadow-hard text-[11px] font-mono font-bold text-foreground">
                <span className="text-brand-dark">●</span> Finance Auto-Notified
              </div>

              <div className="absolute bottom-3 left-3 sm:bottom-6 sm:left-6 p-2.5 sm:p-3 rounded-xl bg-card/95 border-2 border-foreground shadow-hard backdrop-blur-xs flex items-center gap-2.5 sm:gap-3 max-w-[calc(100%-1.5rem)] sm:max-w-none">
                <div className="size-8 sm:size-9 rounded-lg bg-brand-tint border border-brand/40 flex items-center justify-center text-brand-dark shrink-0">
                  <Zap className="size-4 sm:size-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs font-mono text-muted-foreground truncate">Nova Skincare Campaign</div>
                  <div className="font-display font-bold text-xs sm:text-sm text-foreground truncate">₹1,50,000 Settled</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

