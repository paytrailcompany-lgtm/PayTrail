import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, RotateCcw, ShieldCheck, Clock, CreditCard, Mail, HelpCircle } from 'lucide-react';
import { siteConfig } from '@/lib/site-config';
import { SupportEmailLink } from '@/components/shared/support-email-link';
import { WhatsAppIcon } from '@/components/shared/social-icons';
import { LandingFooter } from '@/components/landing/landing-footer';

export const metadata: Metadata = {
  title: 'Cancellation & Refund Policy | PayTrail',
  description:
    'Transparent cancellation and refund policy for PayTrail creator subscriptions, compliant with Indian Consumer Protection guidelines and Razorpay digital payments.',
  alternates: {
    canonical: '/refund-cancellation',
  },
  openGraph: {
    title: 'Cancellation & Refund Policy | PayTrail',
    description: 'Learn how cancellations and refunds work on PayTrail.',
    url: 'https://www.paytrail.online/refund-cancellation',
  },
};

export default function RefundCancellationPage() {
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
          <div className="space-y-2 pb-6 border-b border-border">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-tint border border-brand/30 text-[11px] font-semibold text-brand-dark mb-2">
              <RotateCcw className="size-3.5" />
              <span>Consumer Protection &amp; Billing Transparency</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground font-display">
              Cancellation &amp; Refund Policy
            </h1>
            <p className="text-xs text-muted-foreground">
              Last Updated: November 2026 &bull; Applicable across all {siteConfig.productName} paid subscriptions
            </p>
          </div>

          {/* Section 1: Overview */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-foreground">
              1. Overview &amp; Digital Services Scope
            </h2>
            <p>
              {siteConfig.businessName} (&quot;{siteConfig.productName}&quot;, &quot;we&quot;, &quot;us&quot;) provides automated financial tracking, GST/TDS tax invoice generation, and WhatsApp/email reminder workflows for Indian content creators and influencers.
            </p>
            <p>
              Our subscription plans (Basic and Pro) are recurring digital cloud services charged in Indian Rupees (INR) with applicable 18% Goods &amp; Services Tax (GST). We believe in complete billing transparency with zero hidden cancellation penalties.
            </p>
          </section>

          {/* Section 2: Cancellation Policy */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-foreground">
              2. Subscription Cancellation
            </h2>
            <div className="space-y-2 text-xs text-muted-foreground">
              <p>
                <strong className="text-foreground">&bull; One-Click Cancellation Anytime:</strong> You can cancel your subscription at any time directly through your dashboard at <Link href="/settings?tab=billing" className="text-brand underline font-medium">Settings &rarr; Subscription &amp; Billing</Link>. No need to call or negotiate.
              </p>
              <p>
                <strong className="text-foreground">&bull; Continued Access Until Period End:</strong> When you cancel, your account remains active with full access to all paid features until the final day of your currently paid billing period (monthly or annual).
              </p>
              <p>
                <strong className="text-foreground">&bull; Automatic Charge Halts:</strong> Once cancelled, no further recurring charges will be initiated against your UPI autopay, debit card, or credit card.
              </p>
              <p>
                <strong className="text-foreground">&bull; Safe Data Preservation:</strong> Your past invoices, generated PDF receipts, brand client contacts, and Viral Studio saved items are <strong>never deleted</strong> upon cancellation. Your account gently transitions to the Free plan.
              </p>
            </div>
          </section>

          {/* Section 3: Refund Policy */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-foreground">
              3. Refund Eligibility &amp; Criteria
            </h2>
            <div className="space-y-2 text-xs text-muted-foreground">
              <p>
                <strong className="text-foreground">&bull; 7-Day Money-Back Guarantee on Annual Plans:</strong> First-time subscribers who purchase an annual plan are eligible for a 100% full refund if requested within <strong>seven (7) calendar days</strong> of initial payment, provided no automated brand reminder messages have been dispatched.
              </p>
              <p>
                <strong className="text-foreground">&bull; Monthly Subscriptions:</strong> Monthly subscription fees are non-refundable for partial billing months because cloud resources, AI studio generation tokens, and payment tracking infrastructure are provisioned immediately upon upgrade. You retain uninterrupted access until the end of the 30-day billing period.
              </p>
              <p>
                <strong className="text-foreground">&bull; Duplicate Charges &amp; Technical Errors:</strong> If you were accidentally charged twice due to a network timeout, gateway re-attempt, or technical malfunction, our team will issue an immediate 100% refund for the duplicate transaction upon verification.
              </p>
              <p>
                <strong className="text-foreground">&bull; Service Outage Credits:</strong> In the rare event of verified platform downtime exceeding 48 consecutive hours that prevents critical invoice generation, creators may request a prorated credit toward their next billing cycle.
              </p>
            </div>
          </section>

          {/* Section 4: Refund Timeline & Process */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-foreground">
              4. How to Request a Refund &amp; Processing Timelines
            </h2>
            <div className="rounded-xl bg-secondary/50 p-4 border border-border text-xs space-y-3">
              <p className="font-semibold text-foreground">
                Follow these simple steps to submit a refund inquiry:
              </p>
              <ol className="list-decimal pl-5 space-y-1.5 text-muted-foreground">
                <li>Send an email to <SupportEmailLink variant="minimal" showIcon={false} /> or submit a ticket through our <Link href="/contact" className="text-brand font-semibold underline">Contact Desk</Link>.</li>
                <li>Include your registered PayTrail account email, the Razorpay Payment ID (e.g., <code>pay_...</code> from your invoice receipt), and the reason for your refund request.</li>
                <li>Our team will acknowledge and review your inquiry within <strong>{siteConfig.responseTimeNote}</strong> ({siteConfig.supportHours}).</li>
              </ol>
              <div className="pt-2 border-t border-border/80 text-[11px] text-muted-foreground">
                <p>
                  <strong>Banking Settlement Timeline:</strong> Approved refunds are credited back to the original payment method (bank account via UPI, debit card, or credit card) via Razorpay. Per Indian banking protocols and RBI regulations, refunds typically reflect in your bank statement within <strong>5 to 7 business days</strong>.
                </p>
              </div>
            </div>
          </section>

          {/* Section 5: Contact Details */}
          <section className="space-y-3 pt-4 border-t border-border">
            <h2 className="text-base font-bold text-foreground">
              5. Questions &amp; Support Contact
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              If you have any questions regarding your invoice receipt, tax breakdown, or subscription renewal status, our creator support team is readily available:
            </p>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pt-1">
              <div>
                <SupportEmailLink variant="pill" allowCopy={true} />
              </div>

              {siteConfig.hasWhatsApp && siteConfig.defaultWhatsAppUrl && (
                <a
                  href={siteConfig.defaultWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/20 text-xs font-semibold transition-colors"
                >
                  <WhatsAppIcon className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Chat on WhatsApp</span>
                </a>
              )}

              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-card text-xs font-semibold text-foreground hover:border-brand hover:text-brand transition-colors"
              >
                <HelpCircle className="size-3.5 text-brand" />
                <span>Open Contact Desk</span>
              </Link>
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
