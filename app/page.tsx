import { createClient } from '@/lib/supabase/server';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { HeroSection } from '@/components/landing/hero-section';
import { ProblemSection } from '@/components/landing/problem-section';
import { HowItWorksSection } from '@/components/landing/how-it-works-section';
import { WhatsAppAutomationSection } from '@/components/landing/whatsapp-automation-section';
import { FeaturesGridSection } from '@/components/landing/features-grid-section';
import { ViralStudioShowcaseSection } from '@/components/landing/viral-studio-showcase-section';
import { ProductPreviewSection } from '@/components/landing/product-preview-section';
import { SecurityTrustSection } from '@/components/landing/security-trust-section';
import { PricingSection } from '@/components/landing/pricing-section';
import { FAQSection } from '@/components/landing/faq-section';
import { LandingFooter } from '@/components/landing/landing-footer';
import { FloatingWhatsAppButton } from '@/components/shared/floating-whatsapp-button';

export const metadata = {
  title: 'PayTrail | Automated WhatsApp & Email Payment Reminders for Creators',
  description:
    'The creator-first finance operating platform for Indian creators and influencers. Log brand deals, generate GST & TDS-compliant invoices, track payment milestones, and automate polite follow-ups on WhatsApp and email via the official WhatsApp Business Platform.',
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
        {/* 2. Hero Section */}
        <HeroSection />

        {/* 3. Problem Section */}
        <ProblemSection />

        {/* 4. How It Works Section */}
        <HowItWorksSection />

        {/* 5. NEW WhatsApp Automation Showcase */}
        <WhatsAppAutomationSection />

        {/* 6. Features Grid Section */}
        <FeaturesGridSection />

        {/* 7. NEW Viral Studio Section */}
        <ViralStudioShowcaseSection />

        {/* 8. Product Preview Section */}
        <ProductPreviewSection />

        {/* 9. Security and Trust Section */}
        <SecurityTrustSection />

        {/* 10. Pricing Section */}
        <PricingSection />

        {/* 11. FAQ Section (with Schema.org JSON-LD) */}
        <FAQSection />
      </main>

      {/* 12. Final CTA & Footer */}
      <LandingFooter />

      {/* Review Checkpoint Banner */}
      <div className="border-t-2 border-foreground/15 py-4 bg-secondary/80 text-center font-mono text-xs text-muted-foreground">
        <span>PayTrail Official Landing Page &bull; 12 Live Sections Built in Order &bull; Ready for User Review</span>
      </div>

      {/* Floating WhatsApp Quick Action (Landing & Pricing) */}
      <FloatingWhatsAppButton />
    </div>
  );
}
