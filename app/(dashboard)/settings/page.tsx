import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ProfileSettingsForm } from '@/components/settings/profile-settings-form';
import { TaxBankSettingsForm } from '@/components/settings/tax-bank-settings-form';
import { ReminderRulesForm } from '@/components/settings/reminder-rules-form';
import { PrivacySettingsCard } from '@/components/settings/privacy-settings-card';
import { DEFAULT_REMINDER_STEPS } from '@/lib/reminder-engine';
import { type ReminderStepConfig } from '@/lib/validations/settings';
import { decryptPan, decryptGstin, decryptBankDetails } from '@/lib/security/encryption';
import { maskPAN, maskBankAccount } from '@/lib/logger';
import { Settings, ShieldCheck, Database, KeyRound } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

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
  const rawPan = decryptPan(profile.pan);
  const rawGstin = decryptGstin(profile.gstin);
  const rawBank = decryptBankDetails(profile.bank_details);

  const maskedPan = rawPan ? maskPAN(rawPan) : '';
  const maskedAccount = rawBank?.account_number ? maskBankAccount(rawBank.account_number) : '';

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="size-5 text-zinc-900 dark:text-zinc-100" />
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Account & Engine Settings
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Configure your creator business identity, tax credentials, and automated reminder schedules.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Forms (2 Cols) */}
        <div className="lg:col-span-2 space-y-8">
          {/* 1. Identity & Business */}
          <ProfileSettingsForm
            initialData={{
              fullName: profile.full_name,
              handle: profile.handle,
              businessName: profile.business_name,
              address: profile.address,
              timezone: profile.timezone,
            }}
          />

          {/* 2. Tax Identification & Banking (Sensitive Data Encrypted & Masked) */}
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
            }}
          />

          {/* 3. Reminder Cadence Rules */}
          <ReminderRulesForm initialSteps={steps} />

          {/* 4. Privacy, Data Portability & Rights */}
          <PrivacySettingsCard />
        </div>

        {/* Right Column: Security, Account & Plan Information (1 Col) */}
        <div className="space-y-6">
          {/* Account Security Card */}
          <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-600" />
                Data Protection & RLS Isolation
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500">
                Enterprise security standards
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                  <Database className="size-3 text-zinc-400" />
                  <span>Row-Level Security Active</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Your deals, invoices, PAN, bank coordinates, and contacts are isolated to your authenticated account ID (<span className="font-mono">{user.id.slice(0, 8)}...</span>).
                </p>
              </div>

              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                  <KeyRound className="size-3 text-zinc-400" />
                  <span>Authenticated Account</span>
                </div>
                <p className="text-[11px] text-zinc-500 font-mono">
                  {user.email}
                </p>
              </div>

              <div className="pt-2 text-[11px] text-zinc-400">
                Plan tier: <strong className="text-zinc-700 dark:text-zinc-200 uppercase font-mono">{profile.plan} Plan</strong>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
