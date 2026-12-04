import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ProfileSettingsForm } from '@/components/settings/profile-settings-form';
import { TaxBankSettingsForm } from '@/components/settings/tax-bank-settings-form';
import { ReminderRulesForm } from '@/components/settings/reminder-rules-form';
import { PrivacySettingsCard } from '@/components/settings/privacy-settings-card';
import { AppearanceSettingsCard } from '@/components/settings/appearance-settings-card';
import { DEFAULT_REMINDER_STEPS } from '@/lib/reminder-engine';
import { type ReminderStepConfig } from '@/lib/validations/settings';
import { safeDecryptPan, safeDecryptGstin, safeDecryptBankDetails } from '@/lib/security/encryption';
import { maskPAN, maskBankAccount } from '@/lib/logger';
import { Settings, ShieldCheck, Database, Globe, ArrowRight, MessageSquare, CreditCard, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { HoverInfo } from '@/components/ui/hover-info';

export const metadata = {
  title: 'Settings | PayTrail',
  description: 'Manage creator profile, tax details, UPI credentials, and automated reminder rules.',
};

export default async function SettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 1. Fetch user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (!profile || !profile.onboarding_completed) {
    redirect('/onboarding');
  }

  // Decrypt and mask sensitive identifiers for initial form display
  const panResult = safeDecryptPan(profile.pan);
  const gstinResult = safeDecryptGstin(profile.gstin);
  const bankResult = safeDecryptBankDetails(profile.bank_details);

  const rawPan = panResult.value;
  const rawGstin = gstinResult.value;
  const rawBank = bankResult.value;

  const maskedPan = rawPan ? maskPAN(rawPan) : '';
  const maskedAccount = rawBank?.account_number ? maskBankAccount(rawBank.account_number) : '';
  const hasUndecryptableFields =
    panResult.undecryptable || gstinResult.undecryptable || bankResult.undecryptable;

  // 2. Fetch user reminder rules
  const { data: rule } = await supabase
    .from('reminder_rules')
    .select('*')
    .eq('user_id', user.id)
    .eq('is_default', true)
    .maybeSingle();

  const steps: ReminderStepConfig[] = (rule?.steps as ReminderStepConfig[]) ||
    DEFAULT_REMINDER_STEPS.map((s) => ({ ...s, enabled: true }));

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="size-5 text-foreground" />
            <h1 className="text-xl font-bold tracking-tight text-foreground font-display">
              Account & Engine Settings
            </h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Configure your creator business identity, appearance theme, tax credentials, and automated reminder schedules.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Forms (2 Cols) */}
        <div className="lg:col-span-2 space-y-8">
          {/* 1. Appearance & Theme (Default / Light / Dark) */}
          <AppearanceSettingsCard initialTheme={profile.theme_preference || 'system'} />

          {/* 2. Identity & Business */}
          <ProfileSettingsForm
            initialData={{
              fullName: profile.full_name,
              handle: profile.handle,
              businessName: profile.business_name,
              address: profile.address,
              timezone: profile.timezone,
            }}
          />

          {/* 3. Tax Identification & Banking (Sensitive Data Encrypted & Masked) */}
          <TaxBankSettingsForm
            initialData={{
              pan: maskedPan,
              gstin: rawGstin,
              upiId: profile.upi_id,
              bankDetails: rawBank
                ? {
                    ...rawBank,
                    account_number: maskedAccount,
                  }
                : null,
              undecryptableFields: hasUndecryptableFields
                ? {
                    pan: panResult.undecryptable,
                    gstin: gstinResult.undecryptable,
                    bank: bankResult.undecryptable,
                  }
                : undefined,
            }}
          />

          {/* 4. Reminder Cadence Rules */}
          <ReminderRulesForm initialSteps={steps} />

          {/* 5. Privacy, Data Portability & Rights */}
          <PrivacySettingsCard />
        </div>

        {/* Right Column: Clean Apple-style Connected Services & Security (1 Col) */}
        <div className="space-y-6">
          <Card variant="neo" className="overflow-visible p-0 gap-0">
            <div className="px-5 py-4 border-b border-border/70">
              <h2 className="text-sm font-semibold text-foreground">
                Plan &amp; connected tools
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Hover the info icon on any option to see details.
              </p>
            </div>

            <div className="divide-y divide-border/70">
              {/* 1. Subscription & Billing */}
              <div className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-secondary/40 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-8 rounded-full bg-brand/10 text-brand-dark dark:text-brand flex items-center justify-center shrink-0">
                    <CreditCard className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-foreground">Subscription &amp; Billing</span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-brand/15 text-brand-dark dark:text-brand capitalize">
                        {profile.plan || 'Free'}
                      </span>
                      <HoverInfo
                        title="Subscription & Billing"
                        content="Manage your plan tier, Razorpay renewal cycle, and download GST tax receipts."
                        align="right"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground truncate">Plan, renewals &amp; GST receipts</p>
                  </div>
                </div>
                <Link
                  href="/settings/billing"
                  aria-label="Manage Subscription & Billing"
                  className="size-8 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0 transition-colors"
                >
                  <ChevronRight className="size-4" />
                </Link>
              </div>

              {/* 2. Public Get Paid Page */}
              <div className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-secondary/40 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-8 rounded-full bg-brand/10 text-brand-dark dark:text-brand flex items-center justify-center shrink-0">
                    <Globe className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-foreground">&quot;Get Paid&quot; Public Page</span>
                      <HoverInfo
                        title="Public Creator Page"
                        content="Accept incoming brand sponsorship inquiries without exposing your private email, and share your verified rate card and UPI link."
                        align="right"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground truncate">Portfolio, rate card &amp; UPI link</p>
                  </div>
                </div>
                <Link
                  href="/settings/get-paid"
                  aria-label="Manage Public Page"
                  className="size-8 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0 transition-colors"
                >
                  <ChevronRight className="size-4" />
                </Link>
              </div>

              {/* 3. WhatsApp Business */}
              <div className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-secondary/40 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-8 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <MessageSquare className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-foreground">WhatsApp Business</span>
                      <HoverInfo
                        title="Meta WhatsApp Business"
                        content="Connect your official Meta WhatsApp Business number to automatically remind brand finance teams when milestone payments become due."
                        align="right"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground truncate">Automated milestone reminders</p>
                  </div>
                </div>
                <Link
                  href="/settings/integrations/whatsapp"
                  aria-label="Manage WhatsApp Business"
                  className="size-8 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0 transition-colors"
                >
                  <ChevronRight className="size-4" />
                </Link>
              </div>

              {/* 4. WhatsApp Voice Assistant */}
              <div className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-secondary/40 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-8 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <MessageSquare className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-foreground">WhatsApp Voice Assistant</span>
                      <HoverInfo
                        title="Voice Deal Logging"
                        content="Forward brand audio messages or speak a quick voice note in English, Hindi, or Hinglish to log draft deals automatically."
                        align="right"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground truncate">Log deals via voice notes</p>
                  </div>
                </div>
                <Link
                  href="/settings/whatsapp"
                  aria-label="Configure WhatsApp Voice Assistant"
                  className="size-8 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0 transition-colors"
                >
                  <ChevronRight className="size-4" />
                </Link>
              </div>
            </div>
          </Card>

          {/* Compact Account Security Card */}
          <Card variant="neo" className="overflow-visible p-5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                <span>Account protection</span>
              </div>
              <HoverInfo
                title="Row-Level Security Active"
                content={`Your deals, invoices, PAN, bank coordinates, and contacts are isolated to your authenticated account (${user.email}) with ID ${user.id.slice(0, 8)}...`}
                align="right"
              />
            </div>
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Database className="size-3.5 shrink-0" />
              <span>Row-level isolation &amp; encrypted credentials active</span>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
