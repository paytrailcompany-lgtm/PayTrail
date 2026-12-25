'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  Clock,
  FileCheck,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { InstallPayTrailButton } from '@/components/pwa/install-paytrail-button';
import { siteConfig } from '@/lib/site-config';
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

export function LandingFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <>
      {/* Final Call to Action Section */}
      <section className="landing-section border-t border-foreground/15 bg-background relative overflow-x-clip">
        <div aria-hidden="true" className="landing-grid-bg absolute inset-0 pointer-events-none" />
        <div aria-hidden="true" className="landing-orange-glow absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto w-[48rem] h-[28rem] pointer-events-none" />
        <div className="landing-container relative z-10 text-center space-y-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <Sparkles className="size-3.5" />
            Start in Under Two Minutes
          </div>

          <h2 className="font-display landing-heading font-black tracking-tight text-foreground max-w-3xl mx-auto">
            Stop chasing brands for{' '}
            <span className="editorial-highlight">payments.</span>
          </h2>

          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Connect your verified WhatsApp Business account, send GST-ready invoices with dynamic UPI QR codes, and automate professional follow-ups. Get paid directly into your bank account.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <Link
              href="/signup"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'lg' }),
                'w-full sm:w-auto font-bold gap-2 text-base shadow-hard min-h-[48px] touch-manipulation'
              )}
            >
              Get started free
              <ArrowRight className="size-5" />
            </Link>
            <Link
              href="/#pricing"
              className={cn(
                buttonVariants({ variant: 'neo', size: 'lg' }),
                'w-full sm:w-auto font-semibold text-base min-h-[48px] touch-manipulation'
              )}
            >
              View pricing plans
            </Link>
            <InstallPayTrailButton
              source="footer_cta"
              label="Install PayTrail"
              variant="outline"
              size="lg"
              className="w-full sm:w-auto min-h-[48px] border-foreground/25 hover:border-brand/50 bg-card"
            />
          </div>

          <p className="text-xs font-mono text-muted-foreground flex items-center justify-center gap-2 pt-2">
            <ShieldCheck className="size-4 text-emerald-600" />
            Official WhatsApp Business Platform &bull; Direct bank/UPI settlement &bull; No credit card required
          </p>
        </div>
      </section>

      {/* Main Footer Links */}
      <footer className="border-t border-foreground/15 bg-card py-14 overflow-x-clip">
        <div className="landing-container grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Column 1: Brand & Statutory Identity */}
          <div className="space-y-4 min-w-0">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="size-10 rounded-xl bg-white border-2 border-foreground shadow-hard flex items-center justify-center p-1 transition-transform group-hover:-translate-y-0.5 overflow-hidden">
                <Image
                  src="/images/logo-mark.webp"
                  alt={`${siteConfig.productName} Logo`}
                  width={36}
                  height={36}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="font-display text-xl font-black tracking-tight text-foreground leading-none">
                Pay<span className="text-brand">Trail</span>
              </span>
            </Link>

            <p className="text-xs text-muted-foreground leading-relaxed">
              The creator-first finance and payment automation platform for Indian creators, influencers, and digital talent.
            </p>

            <div className="space-y-1.5 pt-1 text-xs">
              <div className="font-semibold text-foreground">
                {siteConfig.businessName}
              </div>

              {siteConfig.hasAddress && (
                <div className="text-[11px] text-muted-foreground flex items-start gap-1.5">
                  <MapPin className="size-3.5 shrink-0 mt-0.5 text-brand" />
                  <span>{siteConfig.businessAddress}</span>
                </div>
              )}

              {siteConfig.hasGstin && (
                <div className="text-[11px] font-mono text-muted-foreground flex items-center gap-1.5">
                  <FileCheck className="size-3.5 shrink-0 text-emerald-600" />
                  <span>GSTIN: {siteConfig.gstin}</span>
                </div>
              )}
            </div>

            <div className="text-[11px] font-mono text-muted-foreground pt-1">
              &copy; {currentYear} {siteConfig.businessName}. All rights reserved.
            </div>
          </div>

          {/* Column 2: Platform Links */}
          <div className="space-y-3">
            <span className="font-display font-bold text-xs uppercase tracking-wider text-foreground">
              Platform
            </span>
            <ul className="space-y-2 text-xs">
              <li>
                <Link
                  href="/#features"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium"
                >
                  Core Features
                </Link>
              </li>
              <li>
                <Link
                  href="/#whatsapp"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium flex items-center gap-1.5"
                >
                  <span>WhatsApp Automation</span>
                  <span className="text-[9px] px-1 py-0.2 rounded bg-brand/10 text-brand font-mono font-bold">
                    Official WABA
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  href="/#studio"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium"
                >
                  Viral Content Studio
                </Link>
              </li>
              <li>
                <Link
                  href="/#pricing"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium"
                >
                  Pricing Plans
                </Link>
              </li>
              <li>
                <Link
                  href="/install"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium flex items-center gap-1.5"
                >
                  <span>Install PayTrail App</span>
                  <span className="text-[9px] px-1 py-0.2 rounded bg-brand/10 text-brand font-mono font-bold">
                    PWA
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  href="/#faq"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium"
                >
                  Frequently Asked Questions
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Free Public Tools */}
          <div className="space-y-3">
            <span className="font-display font-bold text-xs uppercase tracking-wider text-foreground">
              Free Creator Tools
            </span>
            <ul className="space-y-2 text-xs">
              <li>
                <Link
                  href="/tools"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium"
                >
                  Tools Overview Hub
                </Link>
              </li>
              <li>
                <Link
                  href="/tools/invoice-generator"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium flex items-center gap-1.5"
                >
                  <span>Invoice Generator</span>
                  <span className="text-[9px] px-1 py-0.2 rounded bg-brand/10 text-brand font-mono font-bold">
                    Free
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  href="/tools/tds-calculator"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium"
                >
                  TDS &amp; Take-Home Calculator
                </Link>
              </li>
              <li>
                <Link
                  href="/tools/late-fee-calculator"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium"
                >
                  Late Fee &amp; Follow-up Templates
                </Link>
              </li>
              {process.env.NODE_ENV !== 'production' && (
                <li>
                  <Link
                    href="/design-system"
                    className="text-muted-foreground hover:text-brand transition-colors font-medium"
                  >
                    Design System v2.0
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Column 4: Support & Contact */}
          <div className="space-y-3 min-w-0">
            <span className="font-display font-bold text-xs uppercase tracking-wider text-foreground">
              Support &amp; Contact
            </span>

            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Questions or need help with brand payments? Our team is here for you.
            </p>

            <div className="space-y-2.5 pt-1">
              {/* Anti-scraping Support Email */}
              {siteConfig.hasSupportEmail && (
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
                    Support Email
                  </div>
                  <SupportEmailLink variant="pill" allowCopy={true} />
                </div>
              )}

              {/* WhatsApp Click-to-Chat Button */}
              {siteConfig.hasWhatsApp && siteConfig.defaultWhatsAppUrl && (
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
                    Direct WhatsApp
                  </div>
                  <a
                    href={siteConfig.defaultWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/20 text-xs font-semibold transition-colors shadow-xs touch-manipulation"
                    aria-label="Chat with PayTrail Support on WhatsApp"
                  >
                    <WhatsAppIcon className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>Chat on WhatsApp</span>
                  </a>
                </div>
              )}

              {/* Operating Hours */}
              {siteConfig.supportHours && (
                <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 pt-1">
                  <Clock className="size-3.5 shrink-0 text-brand" />
                  <span>{siteConfig.supportHours}</span>
                </div>
              )}

              {/* Social Channels (Only rendered if URL provided) */}
              {siteConfig.hasSocials && (
                <div className="pt-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                    Connect With Us
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {siteConfig.hasInstagram && (
                      <a
                        href={siteConfig.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-card hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title={`PayTrail on Instagram ${siteConfig.instagramHandle ? `(${siteConfig.instagramHandle})` : ''}`}
                        aria-label="PayTrail on Instagram"
                      >
                        <InstagramIcon className="size-4" />
                      </a>
                    )}
                    {siteConfig.hasYouTube && (
                      <a
                        href={siteConfig.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-card hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title="PayTrail on YouTube"
                        aria-label="PayTrail on YouTube"
                      >
                        <YouTubeIcon className="size-4" />
                      </a>
                    )}
                    {siteConfig.hasX && (
                      <a
                        href={siteConfig.xUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-card hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title="PayTrail on X"
                        aria-label="PayTrail on X"
                      >
                        <XIcon className="size-4" />
                      </a>
                    )}
                    {siteConfig.hasLinkedIn && (
                      <a
                        href={siteConfig.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-card hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title="PayTrail on LinkedIn"
                        aria-label="PayTrail on LinkedIn"
                      >
                        <LinkedInIcon className="size-4" />
                      </a>
                    )}
                    {siteConfig.hasFacebook && (
                      <a
                        href={siteConfig.facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-card hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title="PayTrail on Facebook"
                        aria-label="PayTrail on Facebook"
                      >
                        <FacebookIcon className="size-4" />
                      </a>
                    )}
                    {siteConfig.hasReddit && (
                      <a
                        href={siteConfig.redditUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-border bg-card hover:border-brand hover:text-brand text-muted-foreground transition-colors"
                        title="PayTrail on Reddit"
                        aria-label="PayTrail on Reddit"
                      >
                        <RedditIcon className="size-4" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Link to Contact Page */}
              <div className="pt-1">
                <Link
                  href="/contact"
                  className="text-xs font-bold text-brand hover:underline inline-flex items-center gap-1 group"
                >
                  <span>Contact &amp; Help Center</span>
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Sub-footer Copyright & Legal Bar */}
        <div className="landing-container mt-12 pt-6 border-t border-foreground/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-muted-foreground text-center sm:text-left">
          <div>
            &copy; {currentYear} {siteConfig.businessName}. Non-custodial creator workflow &bull; Direct settlement.
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <Link href="/security" className="hover:text-foreground transition-colors">Security</Link>
            <span>&bull;</span>
            <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
            <span>&bull;</span>
            <Link href="/terms" className="hover:text-foreground transition-colors">Terms &amp; Conditions</Link>
            <span>&bull;</span>
            <Link href="/refund-cancellation" className="hover:text-foreground transition-colors">Refund &amp; Cancellation</Link>
            <span>&bull;</span>
            <Link href="/contact" className="hover:text-foreground transition-colors">Contact</Link>
            <span>&bull;</span>
            <Link href="/tools" className="hover:text-foreground transition-colors">Free Tools</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
