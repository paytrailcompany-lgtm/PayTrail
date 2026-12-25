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
import {
  Settings,
  ShieldCheck,
  Database,
  Globe,
  MessageSquare,
  CreditCard,
  ChevronRight,
  Palette,
  User,
  Landmark,
  Bell,
  Lock,
} from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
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
    <div className="app-container space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5">
            <Settings className="size-5 text-foreground" />
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Account &amp; Engine Settings
            </h1>
          </div>
          <p className="mt-1.5 text-sm sm:text-base text-muted-foreground">
            Configure your creator business identity, appearance theme, tax credentials, and automated reminder schedules.
          </p>
        </div>
      </div>

      {/* Connected Tools Quick Grid (Full-width across top on wide screens) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Link
          href="/settings/billing"
          className="group rounded-xl border border-border bg-card hover:border-brand/40 p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
              <CreditCard className="size-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold text-foreground truncate">Subscription</span>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-brand/15 text-brand capitalize shrink-0">
                  {profile.plan || 'Free'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground truncate mt-0.5">Plan, renewals &amp; GST receipts</p>
            </div>
          </div>
          <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground shrink-0" />
        </Link>

        <Link
          href="/settings/get-paid"
          className="group rounded-xl border border-border bg-card hover:border-brand/40 p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
              <Globe className="size-4" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-semibold text-foreground block truncate">&quot;Get Paid&quot; Page</span>
              <p className="text-xs text-muted-foreground truncate mt-0.5">Portfolio, rate card &amp; UPI link</p>
            </div>
          </div>
          <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground shrink-0" />
        </Link>

        <Link
          href="/settings/integrations/whatsapp"
          className="group rounded-xl border border-border bg-card hover:border-brand/40 p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <MessageSquare className="size-4" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-semibold text-foreground block truncate">WhatsApp Business</span>
              <p className="text-xs text-muted-foreground truncate mt-0.5">Automated milestone reminders</p>
            </div>
          </div>
          <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground shrink-0" />
        </Link>

        <Link
          href="/settings/whatsapp"
          className="group rounded-xl border border-border bg-card hover:border-brand/40 p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <MessageSquare className="size-4" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-semibold text-foreground block truncate">Voice Assistant</span>
              <p className="text-xs text-muted-foreground truncate mt-0.5">Log deals via voice notes</p>
            </div>
          </div>
          <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground shrink-0" />
        </Link>
      </section>

      {/* Two-Column Settings Sections (Description Left, Fields Right on wide screens) */}
      <div className="divide-y divide-border/80">
        {/* 1. Appearance & Theme */}
        <section className="py-8 first:pt-2 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-4 space-y-1.5">
            <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
              <Palette className="size-4 text-muted-foreground" />
              Appearance
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-[44ch]">
              Choose your preferred theme and display language across the PayTrail workspace.
            </p>
          </div>
          <div className="xl:col-span-8 min-w-0">
            <AppearanceSettingsCard initialTheme={profile.theme_preference || 'system'} />
          </div>
        </section>

        {/* 2. Identity & Business */}
        <section className="py-8 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-4 space-y-1.5">
            <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
              <User className="size-4 text-muted-foreground" />
              Creator identity
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-[44ch]">
              Your legal name, handle, business address, and timezone shown on generated invoices.
            </p>
          </div>
          <div className="xl:col-span-8 min-w-0">
            <ProfileSettingsForm
              initialData={{
                fullName: profile.full_name,
                handle: profile.handle,
                businessName: profile.business_name,
                address: profile.address,
                timezone: profile.timezone,
              }}
            />
          </div>
        </section>

        {/* 3. Tax Identification & Banking */}
        <section className="py-8 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-4 space-y-2">
            <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
              <Landmark className="size-4 text-muted-foreground" />
              Tax &amp; payout details
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-[44ch]">
              Encrypted PAN, GSTIN, UPI ID, and bank account details for direct settlements.
            </p>
            <Card className="p-4 border border-border rounded-xl bg-secondary/40 space-y-1.5 mt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                  Account protection
                </span>
                <HoverInfo
                  title="Row-Level Security Active"
                  content={`Your deals, invoices, PAN, bank coordinates, and contacts are isolated to your authenticated account (${user.email}) with ID ${user.id.slice(0, 8)}...`}
                  align="right"
                />
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Database className="size-3.5 shrink-0" />
                <span>Row-level isolation &amp; encrypted credentials</span>
              </p>
            </Card>
          </div>
          <div className="xl:col-span-8 min-w-0">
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
          </div>
        </section>

        {/* 4. Reminder Cadence Rules */}
        <section id="reminders" className="py-8 scroll-mt-20 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-4 space-y-1.5">
            <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
              <Bell className="size-4 text-muted-foreground" />
              Reminder cadence
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-[44ch]">
              Customize when polite follow-ups go out before due dates and after overdue milestones.
            </p>
          </div>
          <div className="xl:col-span-8 min-w-0">
            <ReminderRulesForm initialSteps={steps} />
          </div>
        </section>

        {/* 5. Privacy, Data Portability & Rights */}
        <section className="py-8 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-4 space-y-1.5">
            <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
              <Lock className="size-4 text-muted-foreground" />
              Privacy &amp; data rights
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-[44ch]">
              Manage analytics consent, export your records, or submit DPDP rights requests.
            </p>
          </div>
          <div className="xl:col-span-8 min-w-0">
            <PrivacySettingsCard />
          </div>
        </section>
      </div>
    </div>
  );
}
