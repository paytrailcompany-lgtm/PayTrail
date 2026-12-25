import { createClient } from '@/lib/supabase/server';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { HeroSection } from '@/components/landing/hero-section';
import { HowItWorksSection } from '@/components/landing/how-it-works-section';
import { WhatsAppAutomationSection } from '@/components/landing/whatsapp-automation-section';
import { ProductPreviewSection } from '@/components/landing/product-preview-section';
import { FeaturesGridSection } from '@/components/landing/features-grid-section';
import { PricingSection } from '@/components/landing/pricing-section';
import { SecurityTrustSection } from '@/components/landing/security-trust-section';
import { ViralStudioShowcaseSection } from '@/components/landing/viral-studio-showcase-section';
import { GetAppSection } from '@/components/landing/get-app-section';
import { FAQSection } from '@/components/landing/faq-section';
import { LandingFooter } from '@/components/landing/landing-footer';
import { FloatingWhatsAppButton } from '@/components/shared/floating-whatsapp-button';

export const metadata = {
  title: 'PayTrail | Automated WhatsApp & Email Payment Reminders for Creators',
  description:
    'The creator-first finance operating platform for Indian creators and influencers. Log brand deals, generate GST & TDS-compliant invoices, track payment milestones, and automate polite follow-ups on WhatsApp and email via the official WhatsApp Business Platform.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'PayTrail | Stop Chasing Brands for Payments',
    description:
      'GST & TDS-ready invoices with UPI QR codes, milestone tracking, and automated WhatsApp & email payment reminders for Indian creators.',
    url: '/',
    siteName: 'PayTrail',
    locale: 'en_IN',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PayTrail | Stop Chasing Brands for Payments',
    description:
      'GST & TDS-ready invoices with UPI QR codes, milestone tracking, and automated WhatsApp & email reminders for Indian creators.',
  },
};

export default async function HomePage() {
  let user = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data?.user || null;
  } catch {
    // If Supabase credentials are missing or unreachable, render landing page in unauthenticated state
    user = null;
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-brand selection:text-brand-foreground">
      {/* 1. Navbar */}
      <LandingNavbar isAuthenticated={Boolean(user)} />

      <main className="flex-1 flex flex-col">
        {/* 2. Hero Section with Product Snapshot */}
        <HeroSection />

        {/* 3. How It Works */}
        <HowItWorksSection />

        {/* 4. WhatsApp Automation Demo */}
        <WhatsAppAutomationSection />

        {/* 5. Dashboard & Ledger Preview */}
        <ProductPreviewSection />

        {/* 6. Core Features */}
        <FeaturesGridSection />

        {/* 7. Transparent Pricing */}
        <PricingSection />

        {/* 8. Security & Direct Settlement */}
        <SecurityTrustSection />

        {/* 9. Viral Studio (Bonus Subscriber Benefit) */}
        <ViralStudioShowcaseSection />

        {/* 10. Get the App (Desktop / Laptop / Android / iPhone) */}
        <GetAppSection />

        {/* 11. FAQ Section (with Schema.org JSON-LD) */}
        <FAQSection />
      </main>

      {/* 11. Final CTA & Footer */}
      <LandingFooter />

      {/* Floating WhatsApp Quick Action (Landing & Pricing) */}
      <FloatingWhatsAppButton />
    </div>
  );
}
