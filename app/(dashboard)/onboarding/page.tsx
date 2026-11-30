import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { OnboardingWizard } from '@/components/auth/onboarding-wizard';
import { OnboardingShell } from '@/components/auth/onboarding-shell';

export const metadata = {
  title: 'Onboarding | PayTrail',
  description: 'Complete your creator profile, tax identification, and payout configuration.',
};

export default async function OnboardingPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name, handle, onboarding_completed')
    .eq('id', user.id)
    .single();

  if (profile?.onboarding_completed) {
    redirect('/dashboard');
  }

  // Generate suggested handle from email or name
  const suggestedHandle =
    profile?.handle ||
    user.email?.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') ||
    '';

  const initialData = {
    fullName: profile?.full_name || (user.user_metadata?.full_name as string) || '',
    businessName: profile?.business_name || (user.user_metadata?.business_name as string) || '',
    handle: suggestedHandle,
    email: user.email || '',
  };

  return (
    <OnboardingShell>
      <OnboardingWizard initialData={initialData} />
    </OnboardingShell>
  );
}
