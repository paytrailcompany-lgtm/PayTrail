import type { Metadata } from 'next';
import Link from 'next/link';
import {
  FileText,
  Calculator,
  Clock,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Zap,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { ToolFaqAccordion, type ToolFaqItem } from '@/components/tools/tool-faq-accordion';
import { createClient } from '@/lib/supabase/server';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Free Financial Tools for Indian Creators | PayTrail',
  description:
    'Free GST & TDS invoice generator, creator take-home calculator, and overdue payment late-fee calculator for Indian creators, influencers, and digital freelancers.',
  openGraph: {
    title: 'Free Creator Finance Tools | PayTrail',
    description:
      'Generate GST/TDS invoices with UPI QR codes, calculate Section 194J/194C TDS deductions, and compute late fee interest for brand deals.',
    url: 'https://www.paytrail.online/tools',
    type: 'website',
  },
  alternates: {
    canonical: '/tools',
  },
};

const TOOLS_LIST = [
  {
    title: 'Free Invoice Generator',
    href: '/tools/invoice-generator',
    icon: FileText,
    badge: 'Popular',
    description:
      'Create and print GST & TDS-compliant A4 PDF invoices with dynamic UPI QR codes. 100% client-side privacy with zero server storage.',
    features: [
      'Automatic 18% GST & 10% 194J TDS deductions',
      'Dynamic UPI QR code for Google Pay, PhonePe, Paytm',
      'Print-ready A4 PDF download in your browser',
      'Save directly to your PayTrail dashboard if logged in',
    ],
    cta: 'Generate Invoice Free',
  },
  {
    title: 'TDS & Take-Home Calculator',
    href: '/tools/tds-calculator',
    icon: Calculator,
    badge: 'CBDT Compliant',
    description:
      'Know the exact bank inflow from your brand deals. Understand Section 194J vs 194C rates, annual ₹30,000 exemption thresholds, and GST liability.',
    features: [
      'Compare 10% (194J Creative) vs 1% or 2% (194C Contractor)',
      'Circular 23/2017 compliant: TDS excluded from GST',
      'Exemption threshold tracker (₹30,000/year)',
      'One-click deep link into the invoice generator',
    ],
    cta: 'Calculate Take-Home',
  },
  {
    title: 'Late Fee & Interest Calculator',
    href: '/tools/late-fee-calculator',
    icon: Clock,
    badge: 'Templates Included',
    description:
      'Calculate days overdue and accrued late fee interest. Includes 3 calibrated follow-up templates for Gmail and WhatsApp copy.',
    features: [
      'Prorated monthly interest (1.5%/mo) & annual (18% MSME)',
      'Accrued interest & total claim breakdown',
      '3 follow-up copy tones: Gentle, Formal & Final Demand',
      'One-click copy for WhatsApp and email',
    ],
    cta: 'Calculate Overdue Fees',
  },
];

const HUB_FAQS: ToolFaqItem[] = [
  {
    question: 'Are these creator finance tools completely free to use?',
    answer:
      'Yes, all tools on this hub are 100% free with no sign-up or credit card required. You can generate invoices, calculate TDS deductions, and copy payment reminder templates whenever you need.',
  },
  {
    question: 'Do you store my personal information or invoice data on your servers?',
    answer:
      'No. When you use our public tools without logging in, all calculations, PDF rendering, and UPI QR code generation happen entirely inside your web browser. Nothing is persisted on our database or transmitted to our servers.',
  },
  {
    question: 'What is the standard TDS rate on influencer marketing sponsorships in India?',
    answer:
      'Most brand deals, agency contracts, and creator sponsorships are classified under Section 194J (Professional / Creative Technical Services) at 10%. Some production-heavy contractor engagements with corporate agencies may deduct 1% or 2% under Section 194C. Use our TDS calculator to inspect both.',
  },
  {
    question: 'Can I import my generated invoice into PayTrail to track payments?',
    answer:
      'Yes! If you have a PayTrail account, click "Save as Deal" on the invoice generator to automatically register the brand, create the deal milestone, and start automated payment tracking and reminders.',
  },
];

export default async function ToolsHubPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col selection:bg-brand selection:text-brand-foreground">
      <LandingNavbar isAuthenticated={Boolean(user)} />

      <main className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full space-y-16">
        {/* Header Hero */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-brand/30 bg-brand-tint/20 text-brand-dark dark:text-brand text-xs font-mono font-bold tracking-wide uppercase">
            <Sparkles className="size-3.5" />
            Creator Utilities &bull; 100% Free &bull; No Login Required
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-foreground">
            Free Financial Tools for <span className="text-brand">Indian Creators</span>
          </h1>

          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed">
            Eliminate tax guesswork and unpaid invoice delays. Generate compliant GST &amp; TDS
            invoices, calculate your take-home earnings, and enforce late payment interest.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-6 pt-2 text-xs text-muted-foreground font-medium">
            <span className="flex items-center gap-1.5">
              <Lock className="size-4 text-emerald-600 dark:text-emerald-400" />
              100% Client-Side Privacy
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
              Indian Tax Act &amp; GST Compliant
            </span>
            <span className="flex items-center gap-1.5">
              <Zap className="size-4 text-brand" />
              Zero Registration Needed
            </span>
          </div>
        </div>

        {/* 3 Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {TOOLS_LIST.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.title}
                className="group p-6 rounded-2xl border-2 border-foreground/15 bg-card hover:border-brand/40 shadow-soft hover:shadow-hard-orange transition-all duration-200 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="size-12 rounded-xl bg-brand/10 border border-brand/30 flex items-center justify-center text-brand group-hover:scale-105 transition-transform">
                      <Icon className="size-6" />
                    </div>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-muted text-foreground border border-foreground/10">
                      {tool.badge}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display font-bold text-xl text-foreground group-hover:text-brand transition-colors">
                      {tool.title}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                      {tool.description}
                    </p>
                  </div>

                  <ul className="space-y-2 pt-2 border-t border-foreground/10">
                    {tool.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-xs text-foreground/80">
                        <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6">
                  <Link
                    href={tool.href}
                    className={cn(
                      buttonVariants({ variant: 'brand', size: 'default' }),
                      'w-full font-bold gap-2 shadow-hard-orange'
                    )}
                  >
                    {tool.cta}
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* FAQ Section */}
        <div className="pt-8">
          <ToolFaqAccordion
            title="Frequently Asked Questions About Creator Taxes &amp; Invoices"
            items={HUB_FAQS}
          />
        </div>

        {/* Bottom Banner */}
        <div className="p-8 rounded-2xl border-2 border-brand/30 bg-brand-tint/20 dark:bg-brand/10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center sm:text-left">
            <h3 className="font-display font-black text-2xl text-foreground">
              Tired of chasing brands on WhatsApp?
            </h3>
            <p className="text-sm text-muted-foreground max-w-xl">
              PayTrail automates payment follow-ups to brand finance desks, generates invoices, and
              notifies you the instant funds hit your bank account.
            </p>
          </div>
          <Link
            href="/signup?ref=tools-hub-cta"
            className={cn(
              buttonVariants({ variant: 'brand', size: 'lg' }),
              'font-bold gap-2 shrink-0 shadow-hard-orange'
            )}
          >
            Start Free Today
            <ArrowRight className="size-5" />
          </Link>
        </div>
      </main>
    </div>
  );
}
