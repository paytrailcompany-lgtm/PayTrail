import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  Database,
  Mail,
  Landmark,
  MessageSquare,
  MapPin,
  Cloud,
  Sparkles,
  Activity,
  Gauge,
  Cookie,
  AlertTriangle,
} from 'lucide-react';
import { MultilingualNoticeViewer } from '@/components/dpdp/multilingual-notice-viewer';
import { siteConfig } from '@/lib/site-config';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { LandingFooter } from '@/components/landing/landing-footer';
import { SupportEmailLink } from '@/components/shared/support-email-link';

const canonicalBase = (process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online').replace(/\/+$/, '');

export const metadata: Metadata = {
  title: 'Privacy Policy | PayTrail',
  description:
    'Comprehensive data protection and privacy policy for PayTrail, detailing data collection, encryption, sub-processors, cookies, retention, and rights under India’s DPDP Act, 2023.',
  alternates: {
    canonical: '/privacy',
  },
  openGraph: {
    title: 'Privacy Policy | PayTrail',
    description:
      'Learn how PayTrail collects, encrypts, uses, retains, and protects your creator and invoice data.',
    url: `${canonicalBase}/privacy`,
  },
};

export default function PrivacyPage() {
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

          {/* Main Document Container */}
          <article className="bg-card text-foreground p-5 sm:p-10 md:p-12 rounded-2xl border-2 border-foreground/15 shadow-xs space-y-8 text-sm leading-relaxed">
            {/* DRAFT LEGAL REVIEW BANNER (Preserved per User Protocol) */}
            <div className="rounded-xl bg-amber-500/10 border-2 border-amber-500/40 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
              <AlertTriangle className="size-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold uppercase tracking-wider text-[11px]">
                  DRAFT: Requires Formal Legal Review
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  This Privacy Notice has been prepared to support the requirements of India&apos;s Digital Personal Data Protection Act, 2023 and DPDP Rules, 2025. It is pending final legal counsel review. Do not remove this notice banner without legal sign-off.
                </p>
              </div>
            </div>

            {/* Header */}
            <header className="space-y-3 pb-6 border-b border-border">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="size-3.5" />
                <span>Designed to Support DPDP Act, 2023</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight text-foreground">
                Privacy Policy &amp; Notice
              </h1>
              <p className="text-xs font-mono text-muted-foreground">
                Effective Date: November 28, 2026 &bull; Version 1.0.0 &bull; Applicable to {siteConfig.productName}
              </p>
            </header>

            {/* Multilingual Notice Viewer (English, Hindi, Hinglish) */}
            <MultilingualNoticeViewer />

            {/* Section 1: Introduction & Data Fiduciary */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                1. Introduction &amp; Data Fiduciary Details
              </h2>
              <p className="text-muted-foreground">
                {siteConfig.businessName} (&quot;{siteConfig.productName}&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) operates a SaaS creator deal tracking, GST/TDS invoicing, and automated payment follow-up platform accessible via our website and progressive web application. With respect to personal data collected on the Platform, we act as a <strong className="text-foreground">Data Fiduciary</strong> under India&apos;s <strong className="text-foreground">Digital Personal Data Protection (DPDP) Act, 2023</strong>.
              </p>
              {siteConfig.hasAddress && (
                <p className="text-xs text-muted-foreground flex items-center gap-1.5 font-mono">
                  <MapPin className="size-3.5 text-brand shrink-0" />
                  <span>Registered Address: {siteConfig.businessAddress}</span>
                </p>
              )}
              <p className="text-muted-foreground">
                This Privacy Policy explains what information we collect, why we collect it, how we encrypt and secure it, which third-party sub-processors support our service, how long data is retained, and how you can exercise your privacy rights.
              </p>
            </section>

            {/* Section 2: Information We Collect */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                2. Information We Collect
              </h2>
              <p className="text-muted-foreground">
                We collect only the information necessary to provide and secure PayTrail&apos;s features:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-muted-foreground">
                <li>
                  <strong className="text-foreground">Account Registration &amp; Authentication Data:</strong> Email address, full name, creator `@handle`, timezone, language preference, and authentication metadata managed through Supabase Auth. Passwords are hashed and stored strictly by our authentication provider—PayTrail never stores, logs, emails, or views plaintext passwords. If you choose Google Sign-In, we receive your verified OAuth email and basic Google profile name. Platform owner administration uses hardware/app-based TOTP Multi-Factor Authentication (MFA).
                </li>
                <li>
                  <strong className="text-foreground">Personal, Tax &amp; Remittance Details:</strong> Business or studio name, billing address, Permanent Account Number (PAN) for TDS invoicing workflows, Goods and Services Tax Identification Number (GSTIN), UPI Virtual Payment Address (`upi_id`), and bank settlement details (Account Number, IFSC, Bank Name, Beneficiary Name).
                </li>
                <li>
                  <strong className="text-foreground">Deal, Invoice &amp; Brand Contact Records:</strong> Brand sponsor names, campaign deliverables, milestone due dates and amounts, generated GST/TDS tax invoice line items and PDFs, Brand Approval Portal activity logs (approvals, dispute notes, payment claims, UTR references), and brand/agency contact names, emails, and phone numbers added by creators.
                </li>
                <li>
                  <strong className="text-foreground">Payment &amp; Subscription Billing Information:</strong> When you subscribe to PayTrail&apos;s Basic or Pro plans, we collect checkout billing profile fields (name, email, phone, billing address, optional GSTIN) along with subscription identifiers (`razorpay_subscription_id`, `razorpay_customer_id`, `latest_payment_id`) and plan status. All card/UPI checkout credentials are processed directly by Razorpay; PayTrail never stores raw credit/debit card numbers or CVVs.
                </li>
                <li>
                  <strong className="text-foreground">WhatsApp, AI Studio &amp; Support Data:</strong> WhatsApp verification metadata, creator-authorized Meta WhatsApp Business Account (WABA) connection IDs and encrypted access tokens, reminder delivery logs, Viral Content Studio AI prompts, generated captions/ideas/hashtags, saved library items, and messages submitted via our Contact Desk or brand portal forms.
                </li>
                <li>
                  <strong className="text-foreground">Security, Diagnostic &amp; Usage Logs:</strong> Request rate-limiting counters, immutable `audit_log` entries, security alert records, and redacted error telemetry.
                </li>
              </ul>
            </section>

            {/* Section 3: Cookies & Similar Technologies */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Cookie className="size-4 text-brand shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                  3. Cookies &amp; Similar Technologies
                </h2>
              </div>
              <p className="text-muted-foreground">
                PayTrail uses strictly necessary cookies, local storage preferences, and anti-abuse browser checks rather than behavioral advertising trackers:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-muted-foreground">
                <li>
                  <strong className="text-foreground">Essential Authentication &amp; Security Cookies:</strong> Supabase Auth session cookies (`HttpOnly`, `SameSite=Lax`, `Secure` in production) maintain your signed-in session. Dedicated `HttpOnly`, `SameSite=Strict`, HMAC-protected cookies safeguard verified MFA administrative sessions and read-only support views.
                </li>
                <li>
                  <strong className="text-foreground">Preference Cookies &amp; Local Storage:</strong> Functional storage retains UI theme (`dark`/`light`) and selected language (`paytrail_locale`).
                </li>
                <li>
                  <strong className="text-foreground">Bot &amp; Spam Verification:</strong> Cloudflare Turnstile executes privacy-preserving browser checks on public contact and Brand Portal actions to prevent automated spam.
                </li>
                <li>
                  <strong className="text-foreground">PWA Service Worker Caching:</strong> Our progressive web app caches static marketing assets only and explicitly excludes authenticated routes (`/dashboard`, `/deals`, `/invoices`, `/brands`, `/settings`, `/studio`, `/checkout`, `/onboarding`, `/admin`), `/api/*`, `/portal/*`, and `/u/*` from offline caching.
                </li>
              </ul>
            </section>

            {/* Section 4: How We Use Collected Information */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                4. How We Use Collected Information
              </h2>
              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
                <li>Authenticate users cleanly, enforce workspace boundaries, and execute password resets or MFA verification.</li>
                <li>Enable creators to track brand deals and milestones, calculate GST/TDS splits, generate downloadable invoice PDFs with UPI QR codes, and manage Brand Approval Portals (`/portal/[token]`).</li>
                <li>Dispatch payment follow-up reminders via email or creator-connected WhatsApp Business accounts according to creator-configured rules.</li>
                <li>Process optional AI content generation in Viral Content Studio and optional voice/text deal extraction via WhatsApp.</li>
                <li>Provision and manage Basic/Pro subscriptions, process Razorpay webhook events, emit billing receipts, and honor 7-day annual refund requests.</li>
                <li>Enforce distributed rate limiting, defend against cross-tenant unauthorized access or CSRF/XSS attacks, maintain tax audit records, and respond to support or grievance requests.</li>
              </ul>
            </section>

            {/* Section 5: Data Storage & Security */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Lock className="size-4 text-brand shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                  5. Data Storage &amp; Fintech-Grade Security
                </h2>
              </div>
              <div className="rounded-xl bg-secondary/40 p-4 sm:p-5 border border-border space-y-2.5 text-xs sm:text-sm text-muted-foreground">
                <p>
                  <strong className="text-foreground">&bull; Application-Level AES-256-GCM Encryption:</strong> Sensitive statutory and settlement fields—including PAN, GSTIN, bank account details, creator WABA access tokens, and verification numbers—are encrypted using AES-256-GCM before storage in PostgreSQL. Phone lookup hashes use server-keyed HMAC-SHA256.
                </p>
                <p>
                  <strong className="text-foreground">&bull; PostgreSQL Row-Level Security (RLS):</strong> Every user-owned database table and private `invoices` storage folder enforces strict tenant isolation (`auth.uid()`) so one creator cannot read or modify another creator&apos;s workspace data.
                </p>
                <p>
                  <strong className="text-foreground">&bull; Cryptographic Tokens &amp; Transport Hardening:</strong> Brand Approval Portal links use random cryptographic tokens stored as SHA-256 hashes with expiry controls. Traffic is protected over HTTPS with HSTS, nonce-based Content Security Policy (CSP), `X-Frame-Options: DENY`, and CORS origin validation.
                </p>
                <p>
                  <strong className="text-foreground">&bull; Telemetry Redaction:</strong> Server logs and error monitoring scrubbers actively redact PANs, GSTINs, bank account numbers, passwords, auth cookies, query tokens, and webhook signatures before telemetry leaves our servers. No security system can guarantee absolute immunity, so please safeguard your login credentials and report suspected incidents immediately.
                </p>
              </div>
            </section>

            {/* Section 6: Third-Party Services & Integrations */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                6. Third-Party Services &amp; Sub-Processors
              </h2>
              <p className="text-muted-foreground">
                We integrate only with verified infrastructure and API providers necessary to deliver PayTrail:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Database className="size-3.5 text-emerald-600 shrink-0" />
                    <span>Supabase (Database, Auth &amp; Storage)</span>
                  </div>
                  <p className="text-muted-foreground">
                    Hosted PostgreSQL database, user authentication, and private invoice PDF storage in AWS Mumbai (`ap-south-1`).
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Cloud className="size-3.5 text-foreground shrink-0" />
                    <span>Vercel (Hosting &amp; Scheduled Crons)</span>
                  </div>
                  <p className="text-muted-foreground">
                    Application hosting, edge routing, server functions, and scheduled background cleanup/reminder triggers.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Landmark className="size-3.5 text-blue-600 shrink-0" />
                    <span>Razorpay Software Pvt. Ltd.</span>
                  </div>
                  <p className="text-muted-foreground">
                    RBI-regulated payment aggregator processing SaaS subscription checkouts, UPI/card mandates, and webhooks.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Mail className="size-3.5 text-blue-500 shrink-0" />
                    <span>Resend (Transactional Email)</span>
                  </div>
                  <p className="text-muted-foreground">
                    Delivers creator-initiated payment reminders, subscription receipts, support desk confirmations, and alerts.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <MessageSquare className="size-3.5 text-emerald-500 shrink-0" />
                    <span>Meta Platforms — WhatsApp Cloud API</span>
                  </div>
                  <p className="text-muted-foreground">
                    Delivers creator-authorized payment follow-ups via connected WABA accounts and processes inbound deal logs.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Sparkles className="size-3.5 text-brand shrink-0" />
                    <span>Google LLC (Gemini API &amp; OAuth)</span>
                  </div>
                  <p className="text-muted-foreground">
                    Powers Viral Studio content generation and optional WhatsApp deal parsing, plus optional Google Sign-In.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Gauge className="size-3.5 text-amber-600 shrink-0" />
                    <span>Upstash Redis &amp; Cloudflare Turnstile</span>
                  </div>
                  <p className="text-muted-foreground">
                    Upstash stores ephemeral rate-limit counters; Cloudflare Turnstile blocks automated bots on public forms.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Activity className="size-3.5 text-purple-600 shrink-0" />
                    <span>Sentry (Error Telemetry — EU/DE)</span>
                  </div>
                  <p className="text-muted-foreground">
                    Captures scrubbed crash diagnostics and masked replays (`maskAllText`, `maskAllInputs`) without storing user IP or PII.
                  </p>
                </div>
              </div>
            </section>

            {/* Section 7: Data Sharing & Disclosure */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                7. Data Sharing &amp; Disclosure
              </h2>
              <p className="text-muted-foreground">
                We <strong className="text-foreground">never sell, rent, or trade</strong> your personal or financial data. Data is shared only in these specific cases:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
                <li>
                  <strong className="text-foreground">Creator-Authorized Brand Recipients:</strong> When you send reminders or share a Brand Approval Portal link (`/portal/[token]`), your chosen invoice details, UPI/bank remittance instructions (as configured on the invoice), and deliverables are displayed to that recipient.
                </li>
                <li>
                  <strong className="text-foreground">Creator-Enabled Public Get-Paid Profile (`/u/[handle]`):</strong> Only the profile fields you explicitly opt to publish are shown publicly; hidden fields such as `upi_id` (when toggled off) and internal account IDs are excluded.
                </li>
                <li>
                  <strong className="text-foreground">Infrastructure Sub-Processors:</strong> Strictly to execute the contracted technical functions described in Section 6.
                </li>
                <li>
                  <strong className="text-foreground">Legal Compliance &amp; Security:</strong> When required by applicable Indian law, tax authority directive, or valid court order, or to investigate fraud, unauthorized access, or platform abuse.
                </li>
              </ul>
            </section>

            {/* Section 8: Data Retention & Deletion */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                8. Data Retention &amp; Account Deletion
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                We retain account and deal workspace records for as long as your account remains active. Temporary verification records (such as WhatsApp OTP verification entries) expire automatically and are purged on a scheduled daily cleanup job.
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                You may permanently close your account at any time in <strong className="text-foreground">Settings &rarr; Account &amp; Privacy</strong> by typing <code className="px-1.5 py-0.5 rounded bg-secondary text-foreground font-mono text-[11px]">DELETE MY ACCOUNT</code>. Upon confirmation, our system immediately deletes saved brand contacts, reminder schedules, WhatsApp message logs, banking/UPI coordinates, and profile PII, and removes your authentication login.
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                <strong className="text-foreground">Statutory Tax Exception:</strong> Under <strong className="text-foreground">Section 44AA of the Income-tax Act, 1961</strong> and <strong className="text-foreground">Section 36 of the Central Goods and Services Tax (CGST) Act, 2017</strong>, issued tax invoices and compliance audit ledgers must be preserved for a minimum of <strong className="text-foreground">six (6) to seven (7) years</strong>. Where statutory retention applies, those archived tax records remain locked strictly for legal compliance and are never used for commercial processing.
              </p>
            </section>

            {/* Section 9: User Rights */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                9. Your Rights Under the DPDP Act, 2023
              </h2>
              <p className="text-muted-foreground">
                As a Data Principal, you may exercise the following rights:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
                <li><strong className="text-foreground">Right to Access:</strong> Review your profile, brand deals, invoices, and billing records inside your dashboard at any time.</li>
                <li><strong className="text-foreground">Right to Data Portability:</strong> Download a complete, decrypted JSON archive of your account records from Settings.</li>
                <li><strong className="text-foreground">Right to Correction / Rectification:</strong> Update inaccurate tax IDs, bank details, or contact fields directly in Settings.</li>
                <li><strong className="text-foreground">Right to Erasure &amp; Consent Withdrawal:</strong> Delete your account via Settings, unlink your WhatsApp WABA integration, or reply `STOP` to opt out of WhatsApp notifications.</li>
                <li><strong className="text-foreground">Right to Grievance Redressal:</strong> Escalate privacy or data-handling concerns to our Grievance Contact listed below.</li>
              </ul>
            </section>

            {/* Section 10: Children's Privacy */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                10. Children&apos;s Privacy
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                PayTrail is intended exclusively for adult professionals, creators, and businesses aged <strong className="text-foreground">18 years or older</strong> (in line with the Indian Contract Act, 1872 and the DPDP Act, 2023 definition of a child). We do not knowingly collect personal data from individuals under 18. If you believe a minor has registered or submitted personal information, please contact us immediately so we can delete the account and purge all associated personal data.
              </p>
            </section>

            {/* Section 11: Changes to Policy */}
            <section className="space-y-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                11. Changes to This Privacy Policy
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                We may update this Privacy Policy to reflect new features, regulatory guidance, or infrastructure sub-processors. Whenever changes are made, we update the &quot;Last Updated&quot; date at the top of this page; for material changes, we may also display an in-app announcement or send notice to your registered email address.
              </p>
            </section>

            {/* Section 12: Grievance Officer & Contact */}
            <section className="space-y-2.5 pt-5 border-t border-border">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                12. Grievance Redressal &amp; Privacy Contact
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                For privacy questions, DPDP Act data requests, or security disclosures under India&apos;s Information Technology rules, please reach out to our privacy desk:
              </p>
              <div className="rounded-xl bg-secondary/40 border border-border p-4 space-y-2 text-xs font-mono text-foreground">
                <p>
                  Data Fiduciary: <strong>{siteConfig.businessName}</strong>
                </p>
                {siteConfig.grievanceOfficerName && (
                  <p>
                    Designated Grievance Officer: <strong>{siteConfig.grievanceOfficerName}</strong>
                  </p>
                )}
                {siteConfig.hasAddress && (
                  <p>Registered Address: {siteConfig.businessAddress}</p>
                )}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>Privacy / Grievance Email:</span>
                  <SupportEmailLink
                    variant="minimal"
                    showIcon={false}
                    label={siteConfig.grievanceEmail || siteConfig.supportEmail}
                  />
                </div>
                <p className="text-muted-foreground">
                  Support Hours: {siteConfig.supportHours} ({siteConfig.responseTimeNote})
                </p>
                <p className="text-muted-foreground">
                  Online Inquiry Form:{' '}
                  <Link href="/contact" className="text-brand underline font-semibold">
                    PayTrail Contact &amp; Help Center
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
