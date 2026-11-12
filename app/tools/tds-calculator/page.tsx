import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Calculator,
  ChevronRight,
  ShieldCheck,
  HelpCircle,
  TrendingUp,
  FileCheck2,
} from 'lucide-react';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { TdsCalculatorClient } from '@/components/tools/tds-calculator-client';
import { ToolFaqAccordion, type ToolFaqItem } from '@/components/tools/tool-faq-accordion';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Creator TDS & Take-Home Calculator (Section 194J vs 194C) | PayTrail',
  description:
    'Calculate exact bank take-home on Indian creator brand deals. Understand Section 194J 10% vs 194C 1%/2% TDS deductions, ₹30k thresholds, and GST impact.',
  openGraph: {
    title: 'Creator TDS & Take-Home Calculator | PayTrail',
    description:
      'Find out how much money will hit your bank account after TDS and GST. Compliant with CBDT Circular 23/2017.',
    url: 'https://www.paytrail.online/tools/tds-calculator',
    type: 'website',
  },
  alternates: {
    canonical: '/tools/tds-calculator',
  },
};

const TDS_FAQS: ToolFaqItem[] = [
  {
    question: 'Why did the brand deduct 10% TDS instead of 1% or 2%?',
    answer:
      'Most brand sponsorship, creative storytelling, and social media posting agreements are classified as "Professional or Technical Services" under Section 194J of the Income Tax Act, which mandates a 10% deduction. Section 194C (1% for individuals, 2% for companies) applies only to pure production contracts (like hiring a videography crew) where intellectual creativity or influencer endorsement is not the primary scope.',
  },
  {
    question: 'Is the ₹30,000 threshold per deal or per financial year?',
    answer:
      'The threshold of ₹30,000 under Section 194J and Section 194C is aggregated per deductor (per brand/agency) across the entire financial year (April 1 to March 31). If you do two ₹20,000 deals with the same brand in one year, once the cumulative total crosses ₹30,000, TDS is deducted on the full amount.',
  },
  {
    question: 'How do I get my TDS back if my total income is below the taxable limit?',
    answer:
      'The TDS deducted by brands is credited to your PAN in Form 26AS. When you file your annual Income Tax Return (ITR-3 or ITR-4 under Section 44ADA), if your total tax liability is less than the TDS deducted, the Income Tax Department refunds the excess directly into your bank account with interest.',
  },
  {
    question: 'Can the brand deduct TDS on the 18% GST amount?',
    answer:
      'No. The Central Board of Direct Taxes (CBDT) issued Circular No. 23/2017 clarifying that wherever the GST component indicated in the invoice is separately stated, TDS under Chapter XVII-B should be deducted only on the basic value of services and not on the GST component.',
  },
];

export default async function TdsCalculatorPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-brand selection:text-brand-foreground">
      <LandingNavbar isAuthenticated={Boolean(user)} />

      <main className="flex-1 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full space-y-12">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground transition-colors">
            Home
          </Link>
          <ChevronRight className="size-3.5" />
          <Link href="/tools" className="hover:text-foreground transition-colors">
            Free Tools
          </Link>
          <ChevronRight className="size-3.5" />
          <span className="font-semibold text-foreground">TDS Calculator</span>
        </nav>

        {/* Page Heading */}
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-black text-foreground">
            Creator TDS &amp; <span className="text-brand">Take-Home Calculator</span>
          </h1>
          <p className="text-sm text-muted-foreground max-w-3xl leading-relaxed">
            Discover the exact bank inflow from brand deals after TDS withholding and GST liabilities.
            Aligned with CBDT Circular 23/2017 and Indian Income Tax regulations.
          </p>
        </div>

        {/* Interactive Tool Component */}
        <TdsCalculatorClient />

        {/* Educational Reference Section: 194J vs 194C */}
        <div className="pt-8 border-t border-foreground/15 space-y-8">
          <div className="space-y-3">
            <h2 className="font-display font-bold text-2xl text-foreground">
              Understanding TDS Sections for Indian Content Creators
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
              Brand contracts and finance teams often debate whether influencer deliverables constitute
              professional creative services or general advertising contracts. Here is how they differ:
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-foreground/15 bg-card">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted text-foreground/80 font-bold uppercase tracking-wider text-[11px] border-b border-foreground/15">
                <tr>
                  <th className="py-3 px-4">Criteria</th>
                  <th className="py-3 px-4">Section 194J (Professional)</th>
                  <th className="py-3 px-4">Section 194C (Contractor)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foreground/10 text-muted-foreground">
                <tr>
                  <td className="py-3 px-4 font-semibold text-foreground">Standard Rate</td>
                  <td className="py-3 px-4 font-mono font-bold text-brand">10% (or 2% for technical)</td>
                  <td className="py-3 px-4 font-mono font-bold text-foreground">
                    1% (Individuals) / 2% (Companies)
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-foreground">Typical Engagements</td>
                  <td className="py-3 px-4">
                    Sponsored reels, brand ambassador deals, creative storytelling, thought leadership
                  </td>
                  <td className="py-3 px-4">
                    Turnkey video production, event coverage, white-label editing contracts
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-foreground">Annual Threshold</td>
                  <td className="py-3 px-4 font-mono">₹30,000 per financial year</td>
                  <td className="py-3 px-4 font-mono">
                    ₹30,000 single contract or ₹1,00,000 aggregate/yr
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-foreground">Presumptive Taxation (44ADA)</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-semibold">
                    Eligible (pay tax on only 50% of gross revenue)
                  </td>
                  <td className="py-3 px-4">Usually assessed under 44AD (6% or 8% profit margin)</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* FAQs */}
          <div className="pt-6">
            <ToolFaqAccordion
              title="Frequently Asked Questions About TDS on Creator Income"
              items={TDS_FAQS}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
