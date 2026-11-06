import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { GetPaidSettingsForm } from '@/components/get-paid/settings-form';
import { normalizePlanId, PRICING_PLANS } from '@/lib/plans';
import { type RateCardItem } from '@/lib/types/database';

export const metadata: Metadata = {
  title: 'Get Paid Link Settings | PayTrail',
  description: 'Manage your public creator profile, rate card, and direct UPI payment link.',
};

export default async function GetPaidSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Fetch creator profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name, handle, upi_id, plan')
    .eq('id', user.id)
    .single();

  const planId = normalizePlanId(profile?.plan);
  const planLimits = PRICING_PLANS[planId].limits;
  const canHideBranding = planLimits.getPaidPage.customBranding;

  // Fetch or prepare link page data
  const { data: linkPage } = await supabase
    .from('creator_link_pages')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  const initialData = {
    handle: linkPage?.handle || profile?.handle || `creator_${user.id.slice(0, 8)}`,
    is_enabled: linkPage?.is_enabled ?? false, // OFF by default
    display_name:
      linkPage?.display_name ||
      profile?.business_name ||
      profile?.full_name ||
      'Creator',
    bio: linkPage?.bio || null,
    avatar_url: linkPage?.avatar_url || null,
    upi_id: linkPage?.upi_id || profile?.upi_id || null,
    show_upi: linkPage?.show_upi ?? true,
    rate_card: (Array.isArray(linkPage?.rate_card)
      ? linkPage.rate_card
      : []) as unknown as RateCardItem[],
    noindex: linkPage?.noindex ?? false,
    hide_branding: linkPage?.hide_branding ?? false,
    view_count: linkPage?.view_count ?? 0,
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="font-display font-black text-2xl sm:text-3xl text-foreground">
          &quot;Get Paid&quot; Link Manager
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Create your personalized public portfolio, showcase verified rate cards, and accept brand inquiries.
        </p>
      </div>

      <GetPaidSettingsForm
        initialData={initialData}
        planId={planId}
        canHideBranding={canHideBranding}
      />
    </div>
  );
}
