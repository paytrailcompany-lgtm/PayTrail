import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { WhatsAppSettingsForm } from '@/components/settings/whatsapp-settings-form';
import { normalizePlanId, PRICING_PLANS } from '@/lib/plans';
import { decrypt } from '@/lib/security/encryption';
import { maskPhoneNumber } from '@/lib/whatsapp/verification';

export const metadata: Metadata = {
  title: 'WhatsApp Voice Assistant Settings | PayTrail',
  description: 'Connect your WhatsApp number to log brand deals with audio voice notes and messages.',
};

export default async function WhatsAppSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const isOwner = Boolean(ownerEmail && user.email?.trim().toLowerCase() === ownerEmail);

  // 1. Fetch user profile & plan entitlements
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan, whatsapp_number_encrypted, whatsapp_verified_at, whatsapp_consent_at')
    .eq('id', user.id)
    .single();

  const planId = normalizePlanId(profile?.plan);
  const planConfig = PRICING_PLANS[planId];
  const monthlyQuota = isOwner ? 999999 : planConfig.limits.whatsappVoiceDealsPerMonth;
  const planName = isOwner ? 'Owner Unlimited' : planConfig.name;

  // 2. Fetch linked WhatsApp account (backward-compatible check)
  const { data: account } = await supabase
    .from('creator_whatsapp_accounts')
    .select('phone, is_verified, is_opted_out, consent_given_at')
    .eq('user_id', user.id)
    .maybeSingle();

  // Determine verified status and masked display number
  let isVerified = false;
  let maskedPhone = '';

  if (profile?.whatsapp_number_encrypted && profile?.whatsapp_verified_at) {
    try {
      const decrypted = decrypt(profile.whatsapp_number_encrypted);
      maskedPhone = maskPhoneNumber(decrypted);
      isVerified = true;
    } catch {
      // fallback if decryption fails
    }
  } else if (account?.is_verified && account?.phone) {
    maskedPhone = maskPhoneNumber(account.phone);
    isVerified = true;
  }

  // 3. Count deals logged this month
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const { count } = await supabase
    .from('whatsapp_deal_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', startOfMonth.toISOString());

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="font-display font-black text-2xl sm:text-3xl text-foreground">
          WhatsApp Assistant Settings
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Link your WhatsApp account to log sponsorship deals on the fly with audio voice notes or text briefs.
        </p>
      </div>

      <WhatsAppSettingsForm
        initialAccount={account}
        initialMaskedPhone={maskedPhone}
        isInitialVerified={isVerified}
        planName={planName}
        monthlyQuota={monthlyQuota}
        usedThisMonth={count || 0}
        isOwner={isOwner}
      />
    </div>
  );
}
