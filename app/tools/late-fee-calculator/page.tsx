import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Clock,
  ChevronRight,
  Scale,
  ShieldAlert,
  HelpCircle,
  FileText,
} from 'lucide-react';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { LateFeeClient } from '@/components/tools/late-fee-client';
import { ToolFaqAccordion, type ToolFaqItem } from '@/components/tools/tool-faq-accordion';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Overdue Invoice & Late Fee Calculator for Creators | PayTrail',
  description:
    'Calculate overdue days and accrued late fee interest on unpaid brand invoices. Includes 3 calibrated follow-up templates for WhatsApp and email.',
  openGraph: {
    title: 'Late Fee & Interest Calculator for Creators | PayTrail',
    description:
      'Compute statutory or contractual interest on delayed brand sponsorships and get copy-paste reminder messages.',
    url: 'https://www.paytrail.online/tools/late-fee-calculator',
    type: 'website',
  },
  alternates: {
    canonical: '/tools/late-fee-calculator',
  },
};

const LATE_FEE_FAQS: ToolFaqItem[] = [
  {
    question: 'Can I legally charge a late fee if it was not written in the contract or email agreement?',
    answer:
      'Under Indian contract law (The Indian Contract Act, 1872), penalties cannot be imposed unilaterally after the fact unless agreed upon in writing beforehand. However, if you are registered as a Micro or Small enterprise under Udyam (MSMED Act, 2006), statutory interest is mandatory by law even if omitted from the contract.',
  },
  {
    question: 'What is the MSMED Act 45-day payment rule for creators?',
    answer:
      'If you possess an MSME Udyam registration (which is free for freelancers and content creators under service NIC codes), Section 15 and 16 of the MSMED Act mandate that buyers must pay within 45 days. Delayed payments legally attract compound interest at three times the RBI bank rate.',
  },
  {
    question: 'Will sending a late fee notice damage my relationship with the brand?',
    answer:
      'We recommend beginning with Tone 1 (Gentle Reminder) for delays under 10 days, which assumes honest administrative oversight. Tone 2 (Formal Notice) should be used after 14-20 days, referencing invoice payment terms. Tone 3 (Final Demand) is reserved for severe non-responsiveness before escalating.',
  },
  {
    question: 'How can I prevent payment delays in future brand deals?',
    answer:
      'Always specify a clear due date (e.g. Net 15 or Net 30) on your invoice, insist on obtaining the direct email of the accounts or finance manager (not just the influencer agency coordinator), and require a 50% advance for deals exceeding ₹1,00,000.',
  },
];

export default async function LateFeeCalculatorPage() {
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
          <span className="font-semibold text-foreground">Late Fee Calculator</span>
        </nav>

        {/* Page Heading */}
        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-black text-foreground">
            Late Fee &amp; <span className="text-brand">Interest Calculator</span>
          </h1>
          <p className="text-sm text-muted-foreground max-w-3xl leading-relaxed">
            Calculate days overdue, accrued interest, and copy professional email and WhatsApp follow-up
            templates to accelerate payment clearance.
          </p>
        </div>

        {/* Interactive Tool Component */}
        <LateFeeClient />

        {/* Educational Reference Section: Late Fee Enforceability */}
        <div className="pt-8 border-t border-foreground/15 space-y-8">
          <div className="space-y-3">
            <h2 className="font-display font-bold text-2xl text-foreground">
              How Late Payment Clauses Work in Creator Agreements
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
              Payment delays are the #1 issue facing Indian creators. Here is how top creators and
              talent agencies structure their contracts to avoid getting ghosted by brand finance desks:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 rounded-xl border border-foreground/15 bg-card space-y-2">
              <div className="size-9 rounded-lg bg-brand/10 border border-brand/30 flex items-center justify-center text-brand">
                <Scale className="size-5" />
              </div>
              <h3 className="font-display font-bold text-base text-foreground">
                Include a Contractual Clause
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Add this sentence to your deal confirmations: &ldquo;Invoices not cleared within 30 days
                of delivery shall attract a 1.5% monthly late administrative fee until full settlement.&rdquo;
              </p>
            </div>

            <div className="p-5 rounded-xl border border-foreground/15 bg-card space-y-2">
              <div className="size-9 rounded-lg bg-brand/10 border border-brand/30 flex items-center justify-center text-brand">
                <Scale className="size-5" />
              </div>
              <h3 className="font-display font-bold text-base text-foreground">
                MSME Samadhaan Protection
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Registered MSMEs can file payment defaults on the Government of India&apos;s MSME
                Samadhaan portal, creating formal legal pressure that corporate compliance departments must answer.
              </p>
            </div>

            <div className="p-5 rounded-xl border border-foreground/15 bg-card space-y-2">
              <div className="size-9 rounded-lg bg-brand/10 border border-brand/30 flex items-center justify-center text-brand">
                <Scale className="size-5" />
              </div>
              <h3 className="font-display font-bold text-base text-foreground">
                Progressive Escalation
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Always start friendly. Most delays are caused by slow internal PO approvals or missing vendor
                onboarding forms rather than malicious intent. Escalate only when communications stop.
              </p>
            </div>
          </div>

          {/* FAQs */}
          <div className="pt-6">
            <ToolFaqAccordion
              title="Frequently Asked Questions About Overdue Invoices &amp; Late Fees"
              items={LATE_FEE_FAQS}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
