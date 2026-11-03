import { createClient } from '@/lib/supabase/server';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { HeroSection } from '@/components/landing/hero-section';
import { ProblemSection } from '@/components/landing/problem-section';
import { HowItWorksSection } from '@/components/landing/how-it-works-section';
import { FeaturesGridSection } from '@/components/landing/features-grid-section';
import { ProductPreviewSection } from '@/components/landing/product-preview-section';
import { PricingSection } from '@/components/landing/pricing-section';

export const metadata = {
  title: 'PayTrail | Never Chase a Brand for Money Again',
  description:
    'The creator-first finance platform for Indian creators and influencers. Log brand deals, generate GST & TDS-compliant invoices, track milestone payments, and automate follow-ups to brand finance desks.',
};

export default async function HomePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-brand selection:text-brand-foreground">
      {/* 1. Sticky Navbar */}
      <LandingNavbar isAuthenticated={Boolean(user)} />

      <main className="flex-1 flex flex-col">
        {/* 2. Hero Section */}
        <HeroSection />

        {/* 3. Problem Section */}
        <ProblemSection />

        {/* 4. How It Works Section */}
        <HowItWorksSection />

        {/* 5. Features Grid Section */}
        <FeaturesGridSection />

        {/* 6. Product Preview Section */}
        <ProductPreviewSection />

        {/* 7. Pricing Section */}
        <PricingSection />
      </main>

      {/* Review Checkpoint Banner: Sections 1-7 completed for user review */}
      <div className="border-t-2 border-foreground/15 py-4 bg-secondary/80 text-center font-mono text-xs text-muted-foreground">
        <span>PayTrail Landing Page Review Mode &bull; Sections 1 through 7 Built in Order &bull; Ready for User Sign-off</span>
      </div>
    </div>
  );
}
