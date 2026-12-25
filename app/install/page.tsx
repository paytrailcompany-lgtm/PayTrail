import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { LandingNavbar } from '@/components/landing/landing-navbar';
import { LandingFooter } from '@/components/landing/landing-footer';
import { InstallGuideView } from '@/components/pwa/install-guide-view';

export const metadata: Metadata = {
  title: 'Install PayTrail App (PWA) | Windows, macOS, Android & iPhone',
  description:
    'Install PayTrail as a fast standalone app directly from your browser on Windows (Edge & Chrome), macOS, Android, and iPhone/iPad — automatic updates and strict financial privacy.',
  alternates: {
    canonical: '/install',
  },
  openGraph: {
    title: 'Install PayTrail App | Windows, macOS, Android & iPhone',
    description:
      'One-click browser install or quick step-by-step setup guide for PayTrail on every device.',
    url: '/install',
    siteName: 'PayTrail',
    locale: 'en_IN',
    type: 'website',
  },
};

export default async function InstallPage() {
  let user = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data?.user || null;
  } catch {
    user = null;
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-brand selection:text-brand-foreground">
      <LandingNavbar isAuthenticated={Boolean(user)} />
      <main className="flex-1 flex flex-col">
        <InstallGuideView />
      </main>
      <LandingFooter />
    </div>
  );
}
