import type { Metadata } from 'next';
import Link from 'next/link';
import {
  FileText,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  Info,
  HelpCircle,
} from 'lucide-react';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { InvoiceToolClient } from '@/components/tools/invoice-tool-client';
import { ToolFaqAccordion, type ToolFaqItem } from '@/components/tools/tool-faq-accordion';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Free GST & TDS Invoice Generator for Indian Creators | PayTrail',
  description:
    'Generate professional, GST & TDS-compliant A4 PDF invoices with dynamic UPI QR codes. 100% free and client-side private for creators, YouTubers, and freelancers.',
  openGraph: {
    title: 'Free Invoice Generator for Indian Creators | PayTrail',
    description:
      'Create compliant invoices for brand sponsorships, Instagram reels, and YouTube videos. Includes GST, TDS, bank wire, and UPI QR codes.',
    url: 'https://www.paytrail.online/tools/invoice-generator',
    type: 'website',
  },
  alternates: {
    canonical: '/tools/invoice-generator',
  },
};

const INVOICE_FAQS: ToolFaqItem[] = [
  {
    question: 'Do I need a GST number to send an invoice to a brand or agency?',
    answer:
      'If your aggregate annual turnover from all creative services and sponsorships is under ₹20 Lakhs (₹10 Lakhs in special category northeastern states), you are legally exempt from GST registration under Section 22 of the CGST Act. You can leave the GST field at 0% and issue a valid commercial bill of supply.',
  },
  {
    question: 'Why does the brand ask for my PAN number on the invoice?',
    answer:
      'Brands and agencies are legally required by the Income Tax Department to deduct TDS (Tax Deducted at Source) under Section 194J (10%) or Section 194C (1% or 2%) before paying you. Having your valid PAN on the invoice ensures the TDS is credited directly to your PAN in Form 26AS and AIS.',
  },
  {
    question: 'How does the UPI QR code on the invoice work?',
    answer:
      'When you enter your UPI VPA (e.g. yourname@okaxis), our tool encodes a standardized NPCI payment link into a high-resolution QR code directly onto the invoice sheet. Brand accounts managers can scan it using Google Pay, PhonePe, Paytm, or BHIM to pay the exact amount immediately.',
  },
  {
    question: 'Is my financial and client data stored on PayTrail servers?',
    answer:
      'No. The invoice generator executes completely inside your browser. Your PAN, bank account details, rates, and client contacts never touch our servers when you download or print the PDF. If you choose to click "Save as Deal", it is securely encrypted into your private PayTrail account.',
  },
];

export default async function InvoiceGeneratorPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-brand selection:text-brand-foreground">
      <div className="print:hidden">
        <LandingNavbar isAuthenticated={Boolean(user)} />
      </div>

      <main className="flex-1 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full space-y-12">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground print:hidden">
          <Link href="/" className="hover:text-foreground transition-colors">
            Home
          </Link>
          <ChevronRight className="size-3.5" />
          <Link href="/tools" className="hover:text-foreground transition-colors">
            Free Tools
          </Link>
          <ChevronRight className="size-3.5" />
          <span className="font-semibold text-foreground">Invoice Generator</span>
        </nav>

        {/* Page Heading */}
        <div className="space-y-2 print:hidden">
          <h1 className="font-display text-3xl sm:text-4xl font-black text-foreground">
            Free GST &amp; TDS <span className="text-brand">Invoice Generator</span>
          </h1>
          <p className="text-sm text-muted-foreground max-w-3xl leading-relaxed">
            Create professional, tax-compliant A4 invoices with dynamic UPI QR codes and bank wire details.
            Everything is computed in your browser with zero data storage.
          </p>
        </div>

        {/* Main Client Tool */}
        <InvoiceToolClient currentUser={user ? { id: user.id, email: user.email } : null} />

        {/* Educational Content: Indian Creator Invoicing Rules */}
        <div className="print:hidden pt-8 border-t border-foreground/15 space-y-8">
          <div className="space-y-3">
            <h2 className="font-display font-bold text-2xl text-foreground">
              What Every Indian Creator Must Know About Invoicing
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
              Invoicing brands as an influencer or digital creative in India requires specific compliance
              with the Income Tax Act (1961) and GST provisions. Missing details often causes finance
              desks to reject or delay invoice clearances.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 rounded-xl border border-foreground/15 bg-card space-y-2">
              <div className="size-9 rounded-lg bg-brand/10 border border-brand/30 flex items-center justify-center text-brand">
                <CheckCircle2 className="size-5" />
              </div>
              <h3 className="font-display font-bold text-base text-foreground">
                1. Stating PAN for TDS Credit
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                If you do not provide a valid PAN, brands are mandated to deduct TDS at a punitive 20%
                under Section 206AA. Ensure your PAN matches your legal identity to claim refunds during ITR filing.
              </p>
            </div>

            <div className="p-5 rounded-xl border border-foreground/15 bg-card space-y-2">
              <div className="size-9 rounded-lg bg-brand/10 border border-brand/30 flex items-center justify-center text-brand">
                <CheckCircle2 className="size-5" />
              </div>
              <h3 className="font-display font-bold text-base text-foreground">
                2. Base Value vs GST Separation
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                As per CBDT Circular No. 23/2017, TDS cannot be deducted on the GST component if GST is
                clearly indicated as a separate item. Our generator automatically applies TDS exclusively
                to the taxable service amount.
              </p>
            </div>

            <div className="p-5 rounded-xl border border-foreground/15 bg-card space-y-2">
              <div className="size-9 rounded-lg bg-brand/10 border border-brand/30 flex items-center justify-center text-brand">
                <CheckCircle2 className="size-5" />
              </div>
              <h3 className="font-display font-bold text-base text-foreground">
                3. Explicit Payment Terms &amp; Due Date
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Never omit the payment due date. Clear terms (e.g. Net 30 or Net 15) establish legal
                grounds for late payment follow-ups and interest calculations if the client delays.
              </p>
            </div>
          </div>

          {/* FAQs */}
          <div className="pt-6">
            <ToolFaqAccordion
              title="Frequently Asked Questions About Creator Invoices"
              items={INVOICE_FAQS}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
