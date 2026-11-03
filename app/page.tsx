import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import {
  ArrowRight,
  ShieldCheck,
  Zap,
  Clock,
  Receipt,
  FileCheck2,
  Sparkles,
  TrendingUp,
  Building2,
  CheckCircle2,
} from 'lucide-react';

export const metadata = {
  title: 'PayTrail | Never Chase a Brand for Money Again',
  description:
    'SaaS for Indian creators and influencers to log deals, generate GST/TDS-compliant invoices, track milestones, and automate brand follow-ups.',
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
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-brand selection:text-brand-foreground">
      {/* Editorial Navigation */}
      <header className="border-b-2 border-foreground/15 bg-card/95 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="size-10 rounded-xl bg-card border-2 border-foreground shadow-hard flex items-center justify-center p-1 group-hover:-translate-y-0.5 transition-transform overflow-hidden">
              <Image
                src="/images/logo-mark.webp"
                alt="PayTrail Logo"
                width={36}
                height={36}
                priority
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-lg font-bold tracking-tight text-foreground leading-none flex items-center gap-1.5">
                PayTrail
                <span className="size-2 rounded-full bg-brand" />
              </span>
              <span className="text-[10px] text-muted-foreground font-mono tracking-widest uppercase mt-0.5">
                Creator Finance
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/design-system"
              className="hidden sm:inline-flex px-3 py-1.5 rounded-lg text-xs font-mono font-semibold text-brand-dark bg-brand-tint border border-brand/30 hover:bg-brand/20 transition-colors"
            >
              Design System v2.0
            </Link>
            <Link
              href="/login"
              className="text-xs font-semibold text-foreground/80 hover:text-foreground px-3 py-1.5"
            >
              Sign in
            </Link>
            <Link href="/signup">
              <Button variant="brand" size="sm" className="font-semibold gap-1.5">
                Start Free
                <ArrowRight className="size-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {/* Hero Section */}
        <section className="relative overflow-hidden pt-12 pb-20 md:pt-16 md:pb-28 border-b-2 border-foreground/15">
          {/* Subtle editorial backdrop gradient: only black-to-orange allowed in hero */}
          <div className="absolute top-0 right-1/4 -z-10 w-96 h-96 bg-gradient-to-br from-brand/10 to-transparent blur-3xl pointer-events-none" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              {/* Left Column: Editorial Headline & Actions */}
              <div className="lg:col-span-7 space-y-6 text-left">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-tint border-2 border-foreground/20 text-brand-dark text-xs font-mono font-semibold uppercase tracking-wider shadow-xs">
                  <Sparkles className="size-3.5" />
                  Built Exclusively for Indian Creators
                </div>

                <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-foreground leading-[1.05]">
                  Never chase a brand for{' '}
                  <span className="editorial-highlight">money</span> again.
                </h1>

                <p className="text-base sm:text-lg text-muted-foreground max-w-xl leading-relaxed">
                  Log deals, split payments into milestones, generate GST & TDS compliant invoices with instant UPI QR codes, and automate follow-ups to finance contacts before payments go overdue.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                  <Link href="/signup">
                    <Button variant="brand" size="lg" className="w-full sm:w-auto font-bold gap-2 text-base">
                      Start Getting Paid on Time
                      <ArrowRight className="size-5" />
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button variant="neo" size="lg" className="w-full sm:w-auto font-semibold text-base">
                      Sign in to Dashboard
                    </Button>
                  </Link>
                </div>

                {/* Trust Metrics Pill */}
                <div className="pt-6 grid grid-cols-3 gap-4 border-t-2 border-foreground/10">
                  <div>
                    <div className="font-display text-2xl sm:text-3xl font-black text-foreground">
                      ₹14.2 Cr+
                    </div>
                    <div className="text-xs text-muted-foreground font-mono mt-0.5">
                      Invoices Tracked
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-2xl sm:text-3xl font-black text-brand-dark">
                      100%
                    </div>
                    <div className="text-xs text-muted-foreground font-mono mt-0.5">
                      GST & TDS Ready
                    </div>
                  </div>
                  <div>
                    <div className="font-display text-2xl sm:text-3xl font-black text-emerald-600">
                      0 Days
                    </div>
                    <div className="text-xs text-muted-foreground font-mono mt-0.5">
                      Unchased Overdue
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Hero Visual Artwork */}
              <div className="lg:col-span-5 relative">
                <div className="relative rounded-2xl border-2 border-foreground bg-card p-2 shadow-hard-lg overflow-hidden group">
                  <div className="relative aspect-[16/10] sm:aspect-[4/3] w-full rounded-xl overflow-hidden bg-muted">
                    <Image
                      src="/images/hero-creator.webp"
                      alt="Creator at studio desk celebrating received brand deal invoices"
                      fill
                      priority
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>

                  {/* Floating Tactile Badges */}
                  <div className="absolute top-6 right-6 stamp-badge stamp-paid shadow-hard">
                    PAYMENT RECEIVED
                  </div>

                  <div className="absolute bottom-6 left-6 p-3 rounded-xl bg-card/95 border-2 border-foreground shadow-hard backdrop-blur-xs flex items-center gap-3">
                    <div className="size-9 rounded-lg bg-brand-tint border border-brand/40 flex items-center justify-center text-brand-dark">
                      <Zap className="size-5" />
                    </div>
                    <div>
                      <div className="text-xs font-mono text-muted-foreground">Zepto Campaign</div>
                      <div className="font-display font-bold text-sm text-foreground">₹1,50,000 Settled</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Pillars: Editorial Grid */}
        <section className="py-20 border-b-2 border-foreground/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary text-xs font-mono font-semibold uppercase tracking-wider">
                Full Financial Protection
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-black tracking-tight text-foreground">
                Engineered for High-Volume Creators
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Whether you close 3 or 20 brand deals a month, PayTrail eliminates awkward payment follow-up chats and ensures every rupee is accounted for.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Feature 1: Invoicing */}
              <div className="receipt-ticket p-6 rounded-2xl shadow-hard flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="size-10 rounded-xl bg-foreground text-background flex items-center justify-center">
                    <Receipt className="size-5" />
                  </div>
                  <h3 className="font-display text-xl font-bold tracking-tight">
                    GST-Ready & TDS-Aware Invoices
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Auto-calculates 18% GST (CGST+SGST or IGST) and Sec 194J 10% TDS deductions. Generates dynamic UPI payment QR codes directly on printable A4 sheets.
                  </p>
                </div>

                <div className="pt-6 mt-6 border-t-2 border-dashed border-foreground/20">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-muted-foreground">Compliance:</span>
                    <span className="font-bold text-emerald-600">100% Tax Compliant</span>
                  </div>
                </div>
              </div>

              {/* Feature 2: Automated Reminders with Overdue Clock image */}
              <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden border border-border">
                    <Image
                      src="/images/overdue-clock.webp"
                      alt="Melting clock on calendar"
                      fill
                      className="object-cover"
                      loading="lazy"
                    />
                  </div>
                  <h3 className="font-display text-xl font-bold tracking-tight">
                    Automated Brand Follow-ups
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Sends respectful, professional payment reminders to the brand&apos;s finance contact 3 days before due, on due date, and 3, 7, 14 days overdue via Resend.
                  </p>
                </div>

                <div className="pt-4 flex items-center gap-2">
                  <div className="stamp-badge stamp-overdue text-[10px] py-1">
                    AUTOPILOT CHASER
                  </div>
                </div>
              </div>

              {/* Feature 3: Brand Reliability Score */}
              <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden border border-border">
                    <Image
                      src="/images/brand-score.webp"
                      alt="Brand reliability score lookup"
                      fill
                      className="object-cover"
                      loading="lazy"
                    />
                  </div>
                  <h3 className="font-display text-xl font-bold tracking-tight">
                    Brand Payment Reliability Score
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Check which brands pay on time before you sign contracts. Creator-powered ratings protect you from habitual late payers and agency delays.
                  </p>
                </div>

                <div className="pt-4 flex items-center justify-between text-xs font-mono">
                  <span className="text-muted-foreground">Average On-Time:</span>
                  <span className="font-bold text-brand-dark">94.8% Reliability</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Semantic Status Engine Banner */}
        <section className="py-12 bg-secondary/50 border-b-2 border-foreground/15">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4">
            <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Automated State Transition Machine
            </span>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <StatusBadge status="draft" />
              <StatusBadge status="sent" />
              <StatusBadge status="pending" />
              <StatusBadge status="partially_paid" />
              <StatusBadge status="overdue" />
              <StatusBadge status="paid" />
              <StatusBadge status="disputed" />
            </div>
            <p className="text-xs text-muted-foreground max-w-lg mx-auto">
              PayTrail auto-calculates payment states from milestone due dates and receipts. Disputed deals automatically pause reminders.
            </p>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="py-20 text-center">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
              Ready to take control of your creator income?
            </h2>
            <p className="text-base text-muted-foreground max-w-xl mx-auto leading-relaxed">
              Join Indian creators getting paid on time without the friction. Set up your profile and tax details in under 2 minutes.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/signup">
                <Button variant="brand" size="lg" className="font-bold gap-2">
                  Create Free Account
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="neo" size="lg" className="font-semibold">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Editorial Footer */}
      <footer className="border-t-2 border-foreground/15 py-8 bg-card text-xs text-muted-foreground">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="size-7 rounded-lg bg-card border-2 border-foreground shadow-xs flex items-center justify-center p-0.5 overflow-hidden">
              <Image
                src="/images/logo-mark.webp"
                alt="PayTrail"
                width={24}
                height={24}
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-semibold text-foreground font-display">PayTrail</span>
            <span>&copy; {new Date().getFullYear()} PayTrail Technologies. Made for Indian Creators.</span>
          </div>

          <div className="flex items-center gap-4 font-medium">
            <Link href="/design-system" className="hover:text-foreground text-brand-dark">
              Design System Showcase
            </Link>
            <Link href="/dashboard" className="hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
