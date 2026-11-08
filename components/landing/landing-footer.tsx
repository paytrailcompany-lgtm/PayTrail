'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

export function LandingFooter() {
  return (
    <>
      {/* Final Call to Action Section */}
      <section className="py-20 md:py-24 border-t-2 border-foreground/15 bg-background relative overflow-hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <Sparkles className="size-3.5" />
            Start in Under Two Minutes
          </div>

          <h2 className="font-display text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-foreground leading-[1.1]">
            Get paid for every brand deal.{' '}
            <span className="editorial-highlight">Automatically.</span>
          </h2>

          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Stop manually chasing brands on WhatsApp. Connect your verified WhatsApp Business account, send GST-ready invoices with dynamic UPI QR codes, and let PayTrail follow up for you.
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
            <a
              href="#pricing"
              className={cn(
                buttonVariants({ variant: 'neo', size: 'lg' }),
                'w-full sm:w-auto font-semibold text-base min-h-[48px] touch-manipulation'
              )}
            >
              View pricing plans
            </a>
          </div>

          <p className="text-xs font-mono text-muted-foreground flex items-center justify-center gap-2 pt-2">
            <ShieldCheck className="size-4 text-emerald-600" />
            Official WhatsApp Business Platform &bull; Direct bank/UPI settlement &bull; No credit card required
          </p>
        </div>
      </section>

      {/* Main Footer Links */}
      <footer className="border-t-2 border-foreground/15 bg-card py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Column */}
          <div className="space-y-4 md:col-span-1">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="size-10 rounded-xl bg-white border-2 border-foreground shadow-hard flex items-center justify-center p-1 transition-transform group-hover:-translate-y-0.5 overflow-hidden">
                <Image
                  src="/images/logo-mark.webp"
                  alt="PayTrail Logo"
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
            <div className="text-[11px] font-mono text-muted-foreground">
              &copy; {new Date().getFullYear()} PayTrail. All rights reserved.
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
            </ul>
          </div>

          {/* Column 4: Compliance & Legal */}
          <div className="space-y-3">
            <span className="font-display font-bold text-xs uppercase tracking-wider text-foreground">
              Tax &amp; Legal Compliance
            </span>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              All tax estimates, TDS calculations, and GST breakdowns adhere to the Indian Income Tax Act (1961) and CBDT guidelines.
            </p>
            <ul className="space-y-1.5 text-xs pt-1">
              <li>
                <Link
                  href="/privacy"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium"
                >
                  Privacy Policy (DPDP 2023)
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium"
                >
                  Terms of Service &amp; Refunds
                </Link>
              </li>
              <li>
                <Link
                  href="/design-system"
                  className="text-muted-foreground hover:text-brand transition-colors font-medium"
                >
                  Design System v2.0
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Sub-footer Copyright Bar */}
        <div className="max-w-7xl mx-auto mt-10 pt-6 border-t border-foreground/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-muted-foreground text-center sm:text-left">
          <div>
            &copy; {new Date().getFullYear()} PayTrail India. Non-custodial creator workflow &bull; Direct settlement.
          </div>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy</Link>
            <span>&bull;</span>
            <Link href="/terms" className="hover:text-foreground transition-colors">Terms</Link>
            <span>&bull;</span>
            <Link href="/tools" className="hover:text-foreground transition-colors">Free Tools</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
