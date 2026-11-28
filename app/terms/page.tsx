import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  FileText,
  CheckCircle2,
  AlertOctagon,
  ShieldAlert,
  Scale,
  AlertTriangle,
} from 'lucide-react';
import { siteConfig } from '@/lib/site-config';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { LandingFooter } from '@/components/landing/landing-footer';
import { SupportEmailLink } from '@/components/shared/support-email-link';

const canonicalBase = (process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online').replace(/\/+$/, '');

export const metadata: Metadata = {
  title: 'Terms & Conditions | PayTrail',
  description:
    'Terms & Conditions, non-custodial creator workflow disclaimers, Razorpay billing terms, acceptable use, IP rights, liability limits, and Indian governing law for PayTrail.',
  alternates: {
    canonical: '/terms',
  },
  openGraph: {
    title: 'Terms & Conditions | PayTrail',
    description:
      'Review the Terms & Conditions governing your use of PayTrail creator invoicing and payment follow-up workflows.',
    url: `${canonicalBase}/terms`,
  },
};

export default function TermsPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      <LandingNavbar />

      <main className="flex-1 py-6 sm:py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Navigation Back */}
          <Link
            href="/"
            className="inline-flex items-center text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors min-h-[44px] sm:min-h-0 touch-manipulation"
          >
            <ArrowLeft className="mr-1.5 size-3.5" />
            Back to {siteConfig.productName}
          </Link>

          {/* Document Container */}
          <article className="bg-card text-foreground p-5 sm:p-10 md:p-12 rounded-2xl border-2 border-foreground/15 shadow-xs space-y-8 text-sm leading-relaxed">
            {/* DRAFT LEGAL REVIEW BANNER (Preserved per User Protocol) */}
            <div className="rounded-xl bg-amber-500/10 border-2 border-amber-500/40 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
              <AlertTriangle className="size-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold uppercase tracking-wider text-[11px]">
                  DRAFT: Requires Formal Legal Review
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  These Terms &amp; Conditions have been updated to support the requirements of India&apos;s Digital Personal Data Protection Act, 2023 and DPDP Rules, 2025. They are pending final legal counsel review. Do not remove this banner until approved by legal counsel.
                </p>
              </div>
            </div>

            {/* Header */}
            <header className="space-y-3 pb-6 border-b border-border">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-tint border border-brand/30 text-[11px] font-mono font-semibold text-brand-dark">
                <FileText className="size-3.5" />
                <span>User &amp; Commercial Agreement</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight text-foreground">
                Terms &amp; Conditions
              </h1>
              <p className="text-xs font-mono text-muted-foreground">
                Effective Date: November 11, 2026 &bull; Last Updated: November 11, 2026 &bull; Applicable across all {siteConfig.productName} tiers
              </p>
            </header>

            {/* Section 1: Introduction & Acceptance */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                1. Introduction &amp; Acceptance of Terms
              </h2>
              <p className="text-muted-foreground">
                These Terms &amp; Conditions (&quot;Terms&quot;) govern your access to and use of the {siteConfig.productName} website, progressive web application, public creator tools, Brand Approval Portals, and related APIs (collectively, the &quot;Platform&quot;), operated by <strong className="text-foreground">{siteConfig.businessName}</strong> (&quot;PayTrail&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;).
              </p>
              <p className="text-muted-foreground">
                By creating an account, authenticating, clicking acceptance during checkout, or using any part of the Platform, you agree to be bound by these Terms and our{' '}
                <Link href="/privacy" className="text-brand font-semibold underline">
                  Privacy Policy
                </Link>
                . If you do not agree, you must immediately stop using the Platform.
              </p>
            </section>

            {/* Section 2: Description of Services & Non-Custodial Disclaimer */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                2. Description of Services &amp; Non-Custodial Scope
              </h2>
              <p className="text-muted-foreground">
                PayTrail is a Software-as-a-Service (SaaS) operations and workflow platform built for Indian content creators, influencers, talent managers, and creative businesses. Features include brand deal and milestone tracking, GST/TDS invoice generation and PDF export, dynamic UPI QR rendering, tokenized Brand Approval Portals (<code className="px-1 py-0.5 rounded bg-secondary text-foreground text-xs font-mono">/portal/[token]</code>), optional public creator Get-Paid showcase pages (<code className="px-1 py-0.5 rounded bg-secondary text-foreground text-xs font-mono">/u/[handle]</code>), free public creator calculators (<code className="px-1 py-0.5 rounded bg-secondary text-foreground text-xs font-mono">/tools</code>), automated email/Meta WhatsApp Business payment reminders, and AI-assisted Viral Content Studio workflows.
              </p>
              <div className="rounded-xl bg-secondary/40 p-4 border border-border space-y-2 text-xs sm:text-sm text-muted-foreground">
                <p>
                  <strong className="text-foreground">&bull; Non-Custodial Workflow:</strong> PayTrail is <strong className="text-foreground">not</strong> a bank, non-banking financial company (NBFC), escrow agent, or payment aggregator for your brand deals. We never hold, receive, pool, or transmit brand-to-creator payouts.
                </p>
                <p>
                  <strong className="text-foreground">&bull; Direct Settlement:</strong> All brand sponsorship payouts occur directly between the brand sponsor or agency and the creator via UPI, NEFT, RTGS, or IMPS into the creator&apos;s designated account.
                </p>
                <p>
                  <strong className="text-foreground">&bull; No Guarantee &amp; No Professional Advice:</strong> PayTrail does not guarantee that brands will pay on time, nor do our GST/TDS calculators, invoice templates, or Viral Studio AI tools constitute legal, tax, Chartered Accountancy (CA), or financial advice.
                </p>
              </div>
            </section>

            {/* Section 3: Eligibility & Account Registration */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                3. User Eligibility &amp; Account Registration
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
                <li>
                  <strong className="text-foreground">Minimum Age &amp; Capacity:</strong> You must be at least <strong className="text-foreground">18 years old</strong> and legally competent to enter into a binding contract under the Indian Contract Act, 1872. If registering on behalf of a studio, agency, or legal entity, you represent that you have full authority to bind that entity.
                </li>
                <li>
                  <strong className="text-foreground">Strict Prohibition on Minor Data (DPDP Act, 2023 Sec 9):</strong> In strict compliance with Section 9 of the Digital Personal Data Protection Act, 2023, PayTrail does not knowingly collect, process, or direct tracking or advertising toward children. You warrant that you are 18 years of age or older, and that all third-party brand contacts or talent representatives entered into your account are adults of at least 18 years of age. Accounts identified as belonging to individuals under 18 are subject to immediate suspension and statutory erasure. Anyone may report an underage account for urgent review via our public <Link href="/data-request" className="text-primary underline">Data Request Portal</Link>.
                </li>
                <li>
                  <strong className="text-foreground">Truthful Registration Data:</strong> You agree to provide accurate business, contact, billing, PAN, and GSTIN details during signup, onboarding, and checkout, and to keep those details current.
                </li>
                <li>
                  <strong className="text-foreground">No Unauthorized Privilege Escalation:</strong> Each account is intended for the registered creator or team workflow and may not be shared as an unauthorized multi-tenant reseller service.
                </li>
              </ul>
            </section>

            {/* Section 4: User Responsibilities & Acceptable Use */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <AlertOctagon className="size-4 text-red-600 shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                  4. User Responsibilities &amp; Acceptable Use
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                You are solely responsible for all invoices you generate, tax rates (GST/TDS) you apply, brand contacts you store, public content you enable on <code className="px-1 py-0.5 rounded bg-secondary text-foreground font-mono text-[11px]">/u/[handle]</code>, and messages dispatched on your behalf. Specifically, you agree that you will <strong className="text-foreground">NOT</strong>:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
                <li><strong className="text-foreground">DPDP Act Creator Warranty on Brand Contacts:</strong> When you enter names, business emails, or phone numbers of brand managers or client finance contacts, you represent, warrant, and covenant that you possess the lawful right, authorization, or commercial relationship to share their contact details with PayTrail for the sole purpose of invoice delivery and milestone payment follow-ups.</li>
                <li>Send unsolicited spam, bulk marketing, or abusive/harassing emails or WhatsApp reminders without an existing commercial relationship or lawful recipient consent.</li>
                <li>Generate fictitious, forged, or fraudulent tax invoices, fabricate TDS claims, or misrepresent GSTIN/PAN registrations (including offenses under the CGST Act, 2017 or Income-tax Act, 1961).</li>
                <li>Upload malicious code, attempt SQL/XSS/CSRF injection, probe non-public routes, scrape user pages, bypass rate limits, or attempt to circumvent PostgreSQL Row-Level Security (RLS).</li>
                <li>Violate Meta WhatsApp Business Commerce Policies, Indian telecommunications/TRAI anti-spam rules, or applicable laws.</li>
              </ul>
            </section>

            {/* Section 5: Account Security & Account Closure */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                5. Account Security &amp; User-Initiated Termination
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                You are responsible for safeguarding your login password, Google OAuth account, Razorpay checkout details, connected WhatsApp Business tokens, and shared Brand Approval Portal URLs. Notify us immediately via the{' '}
                <Link href="/contact" className="text-brand font-semibold underline">
                  Contact Desk
                </Link>{' '}
                if you suspect unauthorized account access.
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                You may export your workspace records and permanently delete your account at any time in <strong className="text-foreground">Settings &rarr; Account &amp; Privacy</strong>. Upon closure, personal profile details, brand contacts, reminders, and remittance coordinates are permanently wiped or anonymized, while issued statutory GST tax invoices and audit ledgers remain retained for 6–7 years as mandated under Indian tax law.
              </p>
            </section>

            {/* Section 6: Subscription Plans & Billing */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                6. Subscription Plans, Pricing &amp; Billing
              </h2>
              <p className="text-muted-foreground">
                PayTrail currently offers three creator subscription tiers (with monthly or annual billing cycles on paid tiers):
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
                <li>
                  <strong className="text-foreground">Free Plan (&#8377;0/month):</strong> Up to 5 active deals, 3 GST-ready invoices per month, manual email reminders, and Viral Studio playbook preview/sample hooks.
                </li>
                <li>
                  <strong className="text-foreground">Basic Plan (&#8377;399/month or &#8377;3,990/year):</strong> Up to 25 active deals, 15 GST/TDS invoices per month with PDF download and dynamic UPI QR codes, automated email reminders, 20 automated WhatsApp reminders per month, custom Get-Paid branding, and core Viral Studio AI quotas.
                </li>
                <li>
                  <strong className="text-foreground">Pro Plan (&#8377;799/month or &#8377;7,990/year):</strong> Unlimited active deals and invoices, 300 automated WhatsApp reminders per month, custom reminder rules &amp; quiet hours, multiple contacts per deal, collection analytics, full Viral Studio AI quotas, and priority support.
                </li>
              </ul>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Subscription fees are charged in Indian Rupees (INR) through <strong className="text-foreground">Razorpay</strong> and are <strong className="text-foreground">exclusive of applicable 18% Goods &amp; Services Tax (GST)</strong>, which is calculated transparently at checkout. Paid subscriptions renew automatically at the end of each monthly or annual billing cycle unless cancelled beforehand. We reserve the right to revise plan pricing with reasonable advance notice before your next renewal.
              </p>
            </section>

            {/* Section 7: Cancellations & Refunds */}
            <section className="space-y-3 p-5 rounded-xl bg-brand-tint/40 border border-brand/30">
              <div className="flex items-center gap-2 text-brand-dark font-display font-bold text-base sm:text-lg">
                <CheckCircle2 className="size-4 shrink-0" />
                <h2>7. Payments, Cancellations &amp; Refund Policy</h2>
              </div>
              <div className="space-y-2 text-xs sm:text-sm text-muted-foreground">
                <p>
                  <strong className="text-foreground">&bull; Cancellation Anytime:</strong> You can cancel auto-renewal anytime from <strong className="text-foreground">Settings &rarr; Subscription &amp; Billing</strong>. Access to paid features continues until the last day of your paid period, after which your account returns to the Free plan with existing invoices/data preserved.
                </p>
                <p>
                  <strong className="text-foreground">&bull; Monthly Plans:</strong> Monthly fees are non-refundable once the billing period begins (zero prorated partial-month refunds).
                </p>
                <p>
                  <strong className="text-foreground">&bull; Annual 7-Day Money-Back Guarantee &amp; Duplicate Charges:</strong> First-time annual subscribers may request a 100% refund within seven (7) calendar days of purchase if no automated brand email/WhatsApp reminders have been sent. Verified duplicate charges or gateway errors are refunded 100% to the original payment method within 5–7 business days via Razorpay. See our full{' '}
                  <Link href="/refund-cancellation" className="text-brand font-semibold underline">
                    Cancellation &amp; Refund Policy
                  </Link>
                  .
                </p>
              </div>
            </section>

            {/* Section 8: Intellectual Property */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                8. Intellectual Property Rights
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                All Platform source code, interfaces, design systems, trademarks, logos (`PayTrail`), calculators, Viral Content Studio educational playbooks, and curated hooks are the exclusive intellectual property of {siteConfig.businessName} and its licensors. You may not copy, resell, reverse-engineer, or redistribute the Platform or its software.
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                You retain full ownership of all creator logos, brand campaign details, invoice records, and personal business content you enter into PayTrail, and grant us a limited, non-exclusive license strictly to process, store, encrypt, and deliver those outputs to your designated recipients. Outputs generated by Viral Studio&apos;s AI models may resemble content produced for other users and are provided without exclusivity or IP clearance warranties.
              </p>
            </section>

            {/* Section 9: Third-Party Services */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                9. Third-Party Services &amp; Integrations
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                PayTrail integrates with external platforms including Supabase, Vercel, Razorpay, Resend, Meta WhatsApp Cloud API, Google (Gemini API &amp; OAuth), Upstash Redis, Cloudflare Turnstile, and Sentry. When you connect your own Meta WhatsApp Business Account (WABA) or initiate subscription billing via Razorpay, your usage of those external platforms is also governed by their respective terms and policies. PayTrail is not liable for delays, template rejections, rate limits, account suspensions, or outages originating on third-party networks (such as Meta WABA approval delays or bank UPI downtime).
              </p>
            </section>

            {/* Section 10: Service Availability & Limitations */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                10. Service Availability, Quotas &amp; Feature Limitations
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                We strive for high reliability, but we do not guarantee uninterrupted, error-free availability or specific delivery speeds for third-party email/WhatsApp networks. Plan limits (such as active deals, monthly invoices, Viral Studio AI quotas, and WhatsApp reminder caps) are enforced technically per plan tier, and we may apply rate limiting or perform scheduled maintenance to protect platform stability.
              </p>
            </section>

            {/* Section 11: Disclaimer of Warranties */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                11. Disclaimer of Warranties
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                To the fullest extent permitted by applicable law, the Platform, calculators, AI-generated content, and invoice templates are provided on an <strong className="text-foreground">&quot;AS IS&quot;</strong> and <strong className="text-foreground">&quot;AS AVAILABLE&quot;</strong> basis, without warranties of any kind—whether express, implied, or statutory—including implied warranties of merchantability, fitness for a particular purpose, non-infringement, tax-filing accuracy, or guaranteed recovery of unpaid brand invoices.
              </p>
            </section>

            {/* Section 12: Limitation of Liability */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="size-4 text-amber-600 shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                  12. Limitation of Liability
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                To the maximum extent permitted under applicable Indian law, {siteConfig.businessName}, its founders, officers, employees, and affiliates shall not be liable for any indirect, incidental, special, consequential, or punitive damages—including loss of revenue, uncollected brand deal payouts, Meta WABA suspension, AI output inaccuracies, or tax/regulatory penalties resulting from inaccurate user-supplied information.
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Our total aggregate liability arising out of or relating to these Terms or the Platform shall in no event exceed the total subscription fees actually paid by you to PayTrail during the <strong className="text-foreground">twelve (12) months</strong> immediately preceding the event giving rise to the claim (or &#8377;1,000 INR if you use only the Free tier).
              </p>
            </section>

            {/* Section 13: Indemnification */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                13. Indemnification
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                You agree to indemnify, defend, and hold harmless {siteConfig.businessName} and its affiliates from and against any claims, damages, losses, regulatory fines, or reasonable legal fees arising from: (a) your breach of these Terms; (b) inaccurate PAN, GSTIN, TDS, or invoice disclosures generated using your account; (c) reminder emails or WhatsApp messages sent by you to brand or third-party contacts without valid permission; or (d) any violation of law or third-party intellectual property rights.
              </p>
            </section>

            {/* Section 14: Suspension & Termination */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                14. Suspension &amp; Termination of Services
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                We may immediately suspend, freeze, restrict, or terminate your access to PayTrail—without prior notice or refund where serious misconduct occurs—if we reasonably determine that you have violated the Acceptable Use rules in Section 4, attempted unauthorized security exploitation, triggered chargeback fraud, or if required by law enforcement or regulatory directive. Provisions relating to Non-Custodial Scope, Intellectual Property, Limitation of Liability, Indemnification, and Governing Law survive termination.
              </p>
            </section>

            {/* Section 15: Changes to Terms */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                15. Changes to These Terms
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                We may update these Terms from time to time to reflect service additions, billing updates, or legal requirements. Updated Terms take effect when posted on this page with an updated &quot;Last Updated&quot; date (and, for material changes, via email or in-app notification). Continued use of PayTrail after changes take effect constitutes your acceptance of the revised Terms.
              </p>
            </section>

            {/* Section 16 & 17: Governing Law, Dispute Resolution & Contact */}
            <section className="space-y-3 pt-5 border-t border-border">
              <div className="flex items-center gap-2">
                <Scale className="size-4 text-brand shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                  16. Governing Law, Dispute Resolution &amp; Contact Information
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                These Terms are governed by and construed strictly in accordance with the laws of the <strong className="text-foreground">Republic of India</strong>, without regard to conflict-of-law principles. Before initiating formal legal action, both parties agree to attempt good-faith resolution by contacting our Support Desk for at least thirty (30) days. Subject to applicable consumer protection law, any unresolved dispute shall be subject to the exclusive jurisdiction of the competent courts in India.
              </p>
              <div className="rounded-xl bg-secondary/40 border border-border p-4 space-y-1.5 text-xs font-mono text-foreground">
                <p>
                  Operator: <strong>{siteConfig.businessName}</strong>
                </p>
                {siteConfig.hasAddress && <p>Address: {siteConfig.businessAddress}</p>}
                {siteConfig.hasGstin && <p>GSTIN: {siteConfig.gstin}</p>}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>Legal &amp; Billing Support:</span>
                  <SupportEmailLink variant="minimal" showIcon={false} />
                </div>
                <p className="text-muted-foreground">
                  Support Hours: {siteConfig.supportHours} &bull;{' '}
                  <Link href="/contact" className="text-brand underline font-semibold">
                    Open PayTrail Contact Desk
                  </Link>
                </p>
              </div>
            </section>
          </article>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
