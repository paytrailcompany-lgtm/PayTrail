import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Mail,
  Clock,
  Sparkles,
  HelpCircle,
  ShieldCheck,
  MapPin,
  FileCheck,
  ArrowRight,
  MessageSquare,
} from 'lucide-react';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { LandingFooter } from '@/components/landing/landing-footer';
import { ContactForm } from '@/components/contact/contact-form';
import { SupportEmailLink } from '@/components/shared/support-email-link';
import {
  WhatsAppIcon,
  InstagramIcon,
  YouTubeIcon,
  XIcon,
  LinkedInIcon,
  FacebookIcon,
  RedditIcon,
} from '@/components/shared/social-icons';
import { siteConfig } from '@/lib/site-config';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Contact Support & Help Center | PayTrail',
  description:
    'Need help with creator invoices, WhatsApp payment reminders, or your subscription? Reach out to PayTrail support via email, WhatsApp, or our secure inquiry desk.',
  alternates: {
    canonical: '/contact',
  },
  openGraph: {
    title: 'Contact PayTrail Support',
    description:
      'Direct creator support desk. We reply within 1 to 2 business days.',
    url: 'https://www.paytrail.online/contact',
  },
};

export default async function ContactPage() {
  let userEmail = '';
  let userName = '';
  let isAuthenticated = false;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      isAuthenticated = true;
      userEmail = user.email || '';
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, business_name')
        .eq('id', user.id)
        .maybeSingle();

      if (profile) {
        userName = profile.full_name || profile.business_name || '';
      }
    }
  } catch {
    // Visitor is unauthenticated
  }

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      {/* Top Navigation */}
      <LandingNavbar isAuthenticated={isAuthenticated} />

      {/* Main Content Area */}
      <main className="flex-1 py-12 md:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-12">
          {/* Header & Hero */}
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
              <Sparkles className="size-3.5" />
              Creator Support Desk
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground leading-[1.15]">
              We&apos;re here to help you{' '}
              <span className="editorial-highlight">get paid.</span>
            </h1>

            <p className="text-base text-muted-foreground leading-relaxed">
              Have questions about brand payment automation, GST invoices, WhatsApp follow-ups, or your subscription? Send us a message and our team will get back to you promptly.
            </p>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-border bg-card text-xs font-mono text-muted-foreground shadow-xs">
              <Clock className="size-3.5 text-brand shrink-0" />
              <span>{siteConfig.responseTimeNote}</span>
            </div>
          </div>

          {/* Two-Column Grid: Left Channels, Right Form */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Direct Channels & Information (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              {/* Direct WhatsApp Channel */}
              {siteConfig.hasWhatsApp && siteConfig.defaultWhatsAppUrl && (
                <div className="p-6 rounded-2xl border-2 border-emerald-600/30 bg-emerald-500/10 dark:bg-emerald-950/20 shadow-hard space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <WhatsAppIcon className="size-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-base text-foreground">
                        Official WhatsApp Support
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Fastest for active creators
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Message our team directly on WhatsApp for real-time questions about invoices, deal links, and follow-ups.
                  </p>
                  <a
                    href={siteConfig.defaultWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors shadow-xs min-h-[44px] touch-manipulation"
                  >
                    <WhatsAppIcon className="size-4 shrink-0" />
                    <span>Open WhatsApp Chat</span>
                  </a>
                </div>
              )}

              {/* Support Email Card */}
              {siteConfig.hasSupportEmail && (
                <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-hard space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-brand-tint border border-brand/30 text-brand-dark flex items-center justify-center shrink-0">
                      <Mail className="size-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-base text-foreground">
                        Support Email
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Direct support inbox
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Prefer email? Send your inquiries, contract reviews, or billing queries directly to our desk:
                  </p>
                  <div className="pt-1">
                    <SupportEmailLink variant="pill" allowCopy={true} />
                  </div>
                </div>
              )}

              {/* Operating Hours & Expectations */}
              <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-hard space-y-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-muted border border-border text-foreground flex items-center justify-center shrink-0">
                    <Clock className="size-5 text-brand" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-foreground">
                      Operating Hours
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Indian Standard Time (IST)
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <div className="font-semibold text-foreground">
                    {siteConfig.supportHours}
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    Inquiries submitted outside business hours are logged immediately and prioritized on the next working morning.
                  </p>
                </div>
              </div>

              {/* Social Channels (if configured) */}
              {siteConfig.hasSocials && (
                <div className="p-6 rounded-2xl border-2 border-foreground/15 bg-card shadow-hard space-y-3">
                  <h3 className="font-display font-bold text-sm uppercase tracking-wider text-foreground">
                    Connect With Us
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    {siteConfig.hasInstagram && (
                      <a
                        href={siteConfig.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-background hover:border-brand hover:text-brand text-xs font-semibold text-foreground transition-colors"
                      >
                        <InstagramIcon className="size-4 shrink-0" />
                        <span>{siteConfig.instagramHandle || 'Instagram'}</span>
                      </a>
                    )}
                    {siteConfig.hasYouTube && (
                      <a
                        href={siteConfig.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-background hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title="YouTube"
                        aria-label="YouTube"
                      >
                        <YouTubeIcon className="size-4" />
                      </a>
                    )}
                    {siteConfig.hasX && (
                      <a
                        href={siteConfig.xUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-background hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title="X"
                        aria-label="X"
                      >
                        <XIcon className="size-4" />
                      </a>
                    )}
                    {siteConfig.hasLinkedIn && (
                      <a
                        href={siteConfig.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-background hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title="LinkedIn"
                        aria-label="LinkedIn"
                      >
                        <LinkedInIcon className="size-4" />
                      </a>
                    )}
                    {siteConfig.hasFacebook && (
                      <a
                        href={siteConfig.facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-background hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title="Facebook"
                        aria-label="Facebook"
                      >
                        <FacebookIcon className="size-4" />
                      </a>
                    )}
                    {siteConfig.hasReddit && (
                      <a
                        href={siteConfig.redditUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-background hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title="Reddit"
                        aria-label="Reddit"
                      >
                        <RedditIcon className="size-4" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Quick FAQ Link */}
              <div className="p-5 rounded-2xl border border-border bg-muted/40 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-foreground">Looking for quick answers?</div>
                  <div className="text-[11px] text-muted-foreground">
                    Check our frequently asked questions about taxes, invoicing, and WABA setup.
                  </div>
                </div>
                <Link
                  href="/#faq"
                  className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
                >
                  <span>View FAQ</span>
                  <ArrowRight className="size-3" />
                </Link>
              </div>

              {/* Statutory Business Details (if configured) */}
              {(siteConfig.hasAddress || siteConfig.hasGstin) && (
                <div className="p-4 rounded-xl border border-border bg-card text-[11px] text-muted-foreground space-y-1.5">
                  <div className="font-semibold text-foreground">
                    {siteConfig.businessName}
                  </div>
                  {siteConfig.hasAddress && (
                    <div className="flex items-start gap-1.5">
                      <MapPin className="size-3.5 shrink-0 mt-0.5 text-brand" />
                      <span>{siteConfig.businessAddress}</span>
                    </div>
                  )}
                  {siteConfig.hasGstin && (
                    <div className="flex items-center gap-1.5 font-mono">
                      <FileCheck className="size-3.5 shrink-0 text-emerald-600" />
                      <span>GSTIN: {siteConfig.gstin}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Column: Interactive Contact Form (7 cols) */}
            <div className="lg:col-span-7">
              <ContactForm
                initialEmail={userEmail}
                initialName={userName}
                defaultTopic="billing"
              />
            </div>
          </div>
        </div>
      </main>

      {/* Global Footer */}
      <LandingFooter />
    </div>
  );
}
