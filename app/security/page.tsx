import Link from 'next/link';
import { ShieldCheck, Lock, ArrowRightLeft, Ban, Trash2, KeyRound, Mail } from 'lucide-react';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { LandingFooter } from '@/components/landing/landing-footer';
import { siteConfig } from '@/lib/site-config';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const metadata = {
  title: 'Security & Data Protection | PayTrail',
  description:
    'Learn how PayTrail protects creator financial records, bank details, and WhatsApp Business integrations with encryption, row-level security, and direct settlement.',
};

const PILLARS = [
  {
    icon: Lock,
    title: 'Tenant Isolation (Row-Level Security)',
    body: 'Brand deals, invoices, milestones, and client contact records are separated per account using Supabase Row Level Security (RLS) policies enforced at the database layer.',
  },
  {
    icon: KeyRound,
    title: 'Encryption at Rest & in Transit',
    body: 'Sensitive fields such as bank account details, PAN information, and Meta WhatsApp Business access tokens are encrypted at rest with AES-256-GCM. All traffic uses HTTPS/TLS.',
  },
  {
    icon: ArrowRightLeft,
    title: 'Non-Custodial Direct Settlement',
    body: 'PayTrail is not a wallet, escrow service, or payment intermediary. Brand payments go directly to your bank account or UPI VPA. Subscription billing is handled via Razorpay.',
  },
  {
    icon: Ban,
    title: 'Recipient Opt-Out Controls',
    body: 'Automated WhatsApp reminders use Meta-approved utility templates from your own verified WhatsApp Business Account. Recipients can reply STOP to immediately halt reminders.',
  },
  {
    icon: Trash2,
    title: 'Data Export & Account Deletion',
    body: 'Authenticated users can export their data or request account erasure directly from the Privacy Center in settings. External data requests are supported via our Data Request page.',
  },
  {
    icon: ShieldCheck,
    title: 'Official Platform Integrations',
    body: 'We integrate only through documented official APIs: Meta WhatsApp Business Platform for messaging, Resend for email delivery, Razorpay for subscriptions, and Supabase for authentication.',
  },
];

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <LandingNavbar />

      <main className="flex-1 py-12 md:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-12">
          <div className="space-y-4 max-w-3xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
              <ShieldCheck className="size-3.5" />
              Security &amp; Trust
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
              How PayTrail protects your data
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              PayTrail handles sensitive creator workflow data including invoices, contact records, and tax details. Below is a plain-language overview of our technical safeguards and operational boundaries.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard space-y-3"
                >
                  <div className="size-10 rounded-xl bg-foreground text-background flex items-center justify-center">
                    <Icon className="size-5" />
                  </div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {item.title}
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border-2 border-foreground bg-secondary/40 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <h2 className="font-display text-xl font-bold text-foreground flex items-center gap-2">
                <Mail className="size-5 text-brand" />
                Report a security concern or data request
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Contact us at{' '}
                <strong className="text-foreground">
                  {siteConfig.supportEmail || 'our contact page'}
                </strong>{' '}
                or review our{' '}
                <Link href="/privacy" className="text-brand font-semibold hover:underline">
                  Privacy Policy
                </Link>{' '}
                and{' '}
                <Link href="/terms" className="text-brand font-semibold hover:underline">
                  Terms &amp; Conditions
                </Link>
                .
              </p>
            </div>
            <Link
              href="/data-request"
              className={cn(buttonVariants({ variant: 'brand', size: 'default' }), 'font-bold shrink-0')}
            >
              Data Request Portal
            </Link>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
