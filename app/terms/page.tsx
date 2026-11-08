import Link from 'next/link';
import { ArrowLeft, FileText, CheckCircle2, AlertOctagon, HelpCircle } from 'lucide-react';
import { siteConfig } from '@/lib/site-config';
import { LandingFooter } from '@/components/landing/landing-footer';
import { SupportEmailLink } from '@/components/shared/support-email-link';

export const metadata = {
  title: 'Terms of Service | PayTrail',
  description: 'Terms of Service, Billing Terms, and Cancellation & Refund Policy for PayTrail.',
};

export default function TermsPage() {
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

        {/* Document Container */}
        <div className="bg-card text-foreground p-5 sm:p-12 rounded-xl border border-border shadow-xs space-y-8 text-sm leading-relaxed">
          {/* Header */}
          <div className="space-y-2 pb-6 border-b border-zinc-200 dark:border-zinc-800">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 text-[11px] font-semibold text-[#FF5A1F] mb-2">
              <FileText className="size-3.5" />
              <span>User & Commercial Agreement</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
              Terms of Service
            </h1>
            <p className="text-xs text-zinc-500">
              Last Updated: November 2026 &bull; Applicable across all PayTrail Tiers
            </p>
          </div>

          {/* Section 1: Agreement to Terms */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              1. Agreement to Terms
            </h2>
            <p>
              By creating an account, logging in, or accessing {siteConfig.productName} (&quot;the Platform&quot;, &quot;we&quot;, &quot;us&quot;, operated by {siteConfig.businessName}), you agree to be bound by these Terms of Service (&quot;Terms&quot;). If you do not agree to all terms, you must not use or access the Platform.
            </p>
          </section>

          {/* Section 2: Platform Purpose & Financial Workflow Disclaimer */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              2. Nature of Service & Financial Disclaimer
            </h2>
            <p>
              PayTrail is a <strong>software-as-a-service (SaaS) workflow and invoice tracking utility</strong> designed for Indian content creators, influencers, and agencies to log brand deliverables, generate GST/TDS tax invoices, and schedule reminder follow-ups.
            </p>
            <div className="rounded-lg bg-zinc-50 dark:bg-zinc-800/40 p-4 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
              <p>
                <strong>&bull; Non-Custodial Workflow:</strong> PayTrail is NOT a bank, payment aggregator, non-banking financial company (NBFC), or custodial escrow service. We do not hold, touch, transmit, or custody creator earnings.
              </p>
              <p>
                <strong>&bull; Remittance Channels:</strong> All brand deal payments occur directly between the brand sponsor and the creator via direct UPI, NEFT, RTGS, or IMPS into the creator&apos;s personal or studio bank account.
              </p>
              <p>
                <strong>&bull; Commercial Guaranty:</strong> PayTrail does not guarantee that a brand sponsor will honor its contractual payment commitments, nor does PayTrail assume liability for late, reduced, or disputed milestone settlements.
              </p>
            </div>
          </section>

          {/* Section 3: Subscription Plans & Billing */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              3. Subscription Plans, Billing & Taxes
            </h2>
            <p>
              PayTrail offers tiered monthly and annual subscription plans:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              <li><strong>Free Plan:</strong> ₹0/month &bull; Up to 5 active brand deals, 3 GST-ready invoices per month, manual email reminders, and Viral Studio sample preview.</li>
              <li><strong>Basic Plan:</strong> ₹399/month (or ₹3,990/year) &bull; Up to 25 active brand deals, 15 GST/TDS-ready invoices per month with PDF download, dynamic UPI QR codes, automated email reminders, 20 automated WhatsApp reminders per month, and core Viral Studio tools.</li>
              <li><strong>Pro Plan:</strong> ₹799/month (or ₹7,990/year) &bull; Unlimited brand deals and invoices, 300 automated WhatsApp reminders per month, custom reminder rules & quiet hours, multiple reminder contacts, collection analytics, and full Viral Content Studio suite with priority support.</li>
            </ul>
            <p className="text-xs">
              Subscriptions are billed in Indian Rupees (INR) through authorized RBI-licensed payment aggregators (e.g. Razorpay). All prices are exclusive of applicable Goods and Services Tax (GST) unless explicitly indicated on the checkout receipt.
            </p>
          </section>

          {/* Section 4: Cancellation and Refund Policy */}
          <section className="space-y-3 p-5 rounded-lg bg-orange-50/40 dark:bg-orange-950/20 border border-orange-200/80 dark:border-orange-900">
            <div className="flex items-center gap-2 text-[#FF5A1F] font-bold text-base">
              <CheckCircle2 className="size-4" />
              <h2>4. Cancellation and Refund Policy</h2>
            </div>
            <div className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300">
              <p>
                <strong>&bull; Cancellation Anytime:</strong> You may cancel your subscription at any time via your Account Settings. Upon cancellation, your subscription remains active until the conclusion of the current billing cycle (month or year). No further automatic charges will occur.
              </p>
              <p>
                <strong>&bull; End-of-Cycle Access:</strong> We do not provide prorated refunds for partial billing months. You retain full access to all paid plan features and data exports until the paid period concludes.
              </p>
              <p>
                <strong>&bull; Annual Plan 7-Day Money-Back Guarantee:</strong> First-time subscribers purchasing an annual plan are eligible for a 100% full refund if requested within 7 calendar days of initial purchase, provided no automated brand reminder emails or WhatsApp messages have been dispatched. Refund requests must be directed to <SupportEmailLink variant="minimal" showIcon={false} /> or requested through our <Link href="/contact" className="text-brand font-semibold underline">Contact Desk</Link>. Review our full <Link href="/refund-cancellation" className="text-brand font-semibold underline">Cancellation &amp; Refund Policy</Link>.
              </p>
            </div>
          </section>

          {/* Section 5: Acceptable Use & Conduct */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <AlertOctagon className="size-4 text-red-600" />
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                5. Acceptable Use Policy
              </h2>
            </div>
            <p className="text-xs">You agree that you will NOT use PayTrail to:</p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              <li>Spam, harass, or broadcast unsolicited automated messages to corporate or brand executives.</li>
              <li>Issue fraudulent, fictitious, or forged tax invoices to misrepresent business revenue or evade taxes.</li>
              <li>Fabricate false TDS claims or misrepresent GST registration details (Section 132 of the CGST Act).</li>
              <li>Reverse engineer, scrape, bypass Row-Level Security, or overload platform infrastructure.</li>
            </ul>
            <p className="text-xs">
              Violations of acceptable use subject the offending creator account to immediate termination without refund and referral to appropriate law enforcement authorities.
            </p>
          </section>

          {/* Section 6: Limitation of Liability */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              6. Limitation of Liability
            </h2>
            <p className="text-xs">
              To the maximum extent permitted by applicable Indian law, PayTrail and its directors, employees, or affiliates shall not be liable for any indirect, punitive, incidental, special, or consequential damages, including loss of business profits, uncollected brand deal payouts, or tax penalties resulting from user-provided inaccurate financial inputs.
            </p>
            <p className="text-xs">
              In no event shall our total aggregate liability exceed the total subscription fees paid by you to PayTrail in the twelve (12) months preceding the claim.
            </p>
          </section>

          {/* Section 7: Governing Law & Jurisdiction */}
          <section className="space-y-2 pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              7. Governing Law &amp; Dispute Resolution
            </h2>
            <p className="text-xs">
              These Terms shall be governed by and construed in accordance with the laws of the Republic of India. Any legal dispute, controversy, or claim arising out of or relating to these Terms shall be subject to the exclusive jurisdiction of the competent courts in India.
            </p>
            <div className="text-xs font-mono text-zinc-500 pt-2 flex flex-wrap items-center gap-1.5">
              <span>Questions regarding these Terms? Contact</span>
              <SupportEmailLink variant="minimal" showIcon={false} />
              <span>or visit our</span>
              <Link href="/contact" className="text-brand underline">Contact Desk</Link>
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
