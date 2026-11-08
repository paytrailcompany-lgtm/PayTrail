import Link from 'next/link';
import { ArrowLeft, ShieldCheck, Lock, Database, Mail, Landmark, MessageSquare, MapPin } from 'lucide-react';
import { siteConfig } from '@/lib/site-config';
import { LandingFooter } from '@/components/landing/landing-footer';
import { SupportEmailLink } from '@/components/shared/support-email-link';

export const metadata = {
  title: 'Privacy Policy | PayTrail',
  description: 'Comprehensive data protection and privacy policy for PayTrail, compliant with the Indian Digital Personal Data Protection (DPDP) Act, 2023.',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground py-6 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Navigation Back */}
        <Link
          href="/"
          className="inline-flex items-center text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors min-h-[44px] sm:min-h-0 touch-manipulation"
        >
          <ArrowLeft className="mr-1.5 size-3.5" />
          Back to PayTrail
        </Link>

        {/* Main Document Container */}
        <div className="bg-card text-foreground p-5 sm:p-12 rounded-xl border border-border shadow-xs space-y-8 text-sm leading-relaxed">
          {/* Header */}
          <div className="space-y-2 pb-6 border-b border-zinc-200 dark:border-zinc-800">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 mb-2">
              <ShieldCheck className="size-3.5" />
              <span>DPDP Act 2023 Compliant</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
              Privacy Policy
            </h1>
            <p className="text-xs text-zinc-500">
              Effective Date: November 2026 &bull; Version 1.0 (India Launch)
            </p>
          </div>

          {/* Section 1: Introduction & Scope */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              1. Introduction & Data Fiduciary Details
            </h2>
            <p>
              {siteConfig.businessName} (&quot;{siteConfig.productName}&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) provides a workflow and automated payment tracking platform designed specifically for Indian digital creators, influencers, and creative agencies. We operate as a <strong>Data Fiduciary</strong> under India&apos;s <strong>Digital Personal Data Protection (DPDP) Act, 2023</strong>.
            </p>
            {siteConfig.hasAddress && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 font-mono">
                <MapPin className="size-3.5 text-brand shrink-0" />
                <span>Registered Address: {siteConfig.businessAddress}</span>
              </p>
            )}
            <p>
              This Privacy Policy describes our transparent policies regarding the collection, encryption, processing, storage, and retention of personal, business, and financial data when you use {siteConfig.productName}.
            </p>
          </section>

          {/* Section 2: Data We Collect */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              2. Categories of Data Collected
            </h2>
            <p>We strictly collect data essential to deliver invoice automation and milestone settlement tracking:</p>
            <ul className="list-disc pl-5 space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
              <li>
                <strong>Identity & Business Details:</strong> Full name, verified creator handle (@handle), business or studio trading name, registered billing address, and timezone.
              </li>
              <li>
                <strong>Indian Statutory Tax Credentials:</strong> Permanent Account Number (PAN) used for TDS deductions under Section 194J/194C of the Income-tax Act, 1961, and Goods and Services Tax Identification Number (GSTIN).
              </li>
              <li>
                <strong>Remittance Coordinates:</strong> Virtual Payment Address (UPI ID) and direct banking coordinates (Account Number, IFSC code, Bank Name, Beneficiary Name) displayed on invoices and reminder notices.
              </li>
              <li>
                <strong>Deal & Commercial Contract Metadata:</strong> Brand sponsor name, campaign deliverables, total contract fee, payment milestone dates, and issued GST invoice line items.
              </li>
              <li>
                <strong>Brand Sponsor Contact Coordinates:</strong> Names, business emails, and mobile numbers of brand marketing managers or agency finance contacts whom creators authorize us to notify for milestone settlements.
              </li>
            </ul>
          </section>

          {/* Section 3: Cryptographic Security & At-Rest Protection */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="size-4 text-[#FF5A1F]" />
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                3. Fintech-Grade Encryption & Data Isolation
              </h2>
            </div>
            <p>
              We treat your tax and financial coordinates as high-sensitivity credentials:
            </p>
            <div className="rounded-lg bg-zinc-50 dark:bg-zinc-800/40 p-4 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
              <p>
                <strong>&bull; AES-256-GCM Application-Level Encryption:</strong> All PAN numbers, bank account numbers, and sensitive coordinates are encrypted in memory on our servers before being written to PostgreSQL. Even in the event of an unauthorized database dump, zero plaintext financial identifiers are decipherable.
              </p>
              <p>
                <strong>&bull; PostgreSQL Row-Level Security (RLS):</strong> Every database table enforces cryptographic tenant isolation. User A cannot view, query, or infer User B&apos;s brand deals, milestone values, or contacts under any circumstance.
              </p>
              <p>
                <strong>&bull; Automated Observability Redaction:</strong> System log sinks, performance monitors, and error dispatchers run active redaction filters that scrub PANs, bank accounts, and tokens before logs are written.
              </p>
            </div>
          </section>

          {/* Section 4: Sub-processors & Third-Party Sharing */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              4. Authorized Sub-processors & Service Providers
            </h2>
            <p>
              We never sell, rent, or monetize creator data. We transmit data strictly to authenticated sub-processors to execute core infrastructure services:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <div className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
                  <Database className="size-3.5 text-emerald-600" />
                  <span>Supabase (PostgreSQL & Auth)</span>
                </div>
                <p className="text-zinc-500">
                  Provides hosted database, authentication, and encrypted private file storage in AWS Mumbai (ap-south-1) region.
                </p>
              </div>

              <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <div className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
                  <Mail className="size-3.5 text-blue-600" />
                  <span>Resend Technologies</span>
                </div>
                <p className="text-zinc-500">
                  Delivers automated payment reminder emails and transactional security notices with strict TLS encryption.
                </p>
              </div>

              <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <div className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
                  <Landmark className="size-3.5 text-blue-500" />
                  <span>Razorpay Software Pvt. Ltd.</span>
                </div>
                <p className="text-zinc-500">
                  RBI-regulated payment aggregator handling creator SaaS subscription billing and webhook payment status callbacks.
                </p>
              </div>

              <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <div className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
                  <MessageSquare className="size-3.5 text-emerald-500" />
                  <span>WhatsApp Cloud API (Meta)</span>
                </div>
                <p className="text-zinc-500">
                  Transmits creator-authorized milestone settlement notices via the official Meta business messaging infrastructure.
                </p>
              </div>
            </div>
          </section>

          {/* Section 5: Creator Rights under DPDP Act 2023 */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              5. Your Rights as a Data Principal
            </h2>
            <p>Under the Digital Personal Data Protection Act, 2023, you hold enforceable rights regarding your data:</p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              <li><strong>Right to Access:</strong> View and review all stored data at any time via your Settings dashboard.</li>
              <li><strong>Right to Data Portability:</strong> Export all deals, invoices, and profile records in a machine-readable JSON archive.</li>
              <li><strong>Right to Rectification:</strong> Update inaccurate tax, banking, or profile information immediately.</li>
              <li><strong>Right to Erasure:</strong> Request permanent deactivation and deletion of your creator account.</li>
            </ul>
          </section>

          {/* Section 6: Statutory Data Retention */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              6. Data Retention & Legal Statutory Obligations
            </h2>
            <p className="text-xs">
              While creators may request account closure at any time, Indian tax and commercial statutes (specifically <strong>Section 44AA of the Income-tax Act, 1961</strong> and <strong>Section 36 of the Central Goods and Services Tax Act, 2017</strong>) mandate the retention of books of accounts, tax invoices, and payment receipts for a minimum of <strong>6 to 7 years</strong> from the end of the relevant assessment year.
            </p>
            <p className="text-xs">
              Upon account closure, personal contact details and reminder cadences are permanently wiped, while tax invoice records are retained in an immutable compliance archive solely for statutory audit obligations.
            </p>
          </section>

          {/* Section 7: Grievance Officer */}
          <section className="space-y-2 pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              7. Grievance Redressal &amp; Contact
            </h2>
            <p className="text-xs">
              In accordance with the DPDP Act 2023 and Information Technology (Intermediary Guidelines) Rules, our designated Grievance Officer may be contacted for any privacy or data rights notice:
            </p>
            {siteConfig.grievanceOfficerName && (
              <p className="text-xs font-semibold text-foreground">
                Grievance Officer: {siteConfig.grievanceOfficerName}
              </p>
            )}
            <div className="text-xs font-mono text-zinc-800 dark:text-zinc-200 space-y-1">
              <div className="flex items-center gap-1.5">
                <span>Grievance Email:</span>
                <SupportEmailLink variant="minimal" showIcon={false} label={siteConfig.grievanceEmail || siteConfig.supportEmail} />
              </div>
              <p className="text-[11px] text-muted-foreground">
                General inquiries and creator support: <Link href="/contact" className="text-brand underline">PayTrail Contact Center</Link>
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* Global Footer */}
      <div className="mt-12">
        <LandingFooter />
      </div>
    </div>
  );
}
