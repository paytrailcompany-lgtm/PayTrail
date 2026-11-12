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
import { Settings, ShieldCheck, Database, KeyRound, Globe, ArrowRight, MessageSquare, CreditCard } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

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

        {/* Right Column: Security, Account & Plan Information (1 Col) */}
        <div className="space-y-6">
          {/* Subscription & Billing Card */}
          <Card className="border-2 border-foreground bg-card shadow-hard">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                  <CreditCard className="size-4 text-brand" />
                  Subscription &amp; Billing
                </CardTitle>
                <span className="font-mono text-[10px] uppercase font-black px-2 py-0.5 rounded bg-brand text-brand-foreground border border-foreground/20">
                  {profile.plan || 'Free'}
                </span>
              </div>
              <CardDescription className="text-xs text-muted-foreground mt-1">
                Manage your plan tier, Razorpay renewal cycle, and download GST receipts.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              <Link
                href="/settings/billing"
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'sm' }),
                  'w-full font-bold text-xs justify-center gap-1.5 shadow-hard border-2 border-foreground min-h-[40px]'
                )}
              >
                Manage Subscription
                <ArrowRight className="size-3.5" />
              </Link>
            </CardContent>
          </Card>

          {/* Public Get Paid Page Card */}
          <Card className="border-2 border-brand/30 bg-card shadow-soft">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                <Globe className="size-4 text-brand" />
                &quot;Get Paid&quot; Public Page
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Your portfolio, rate card &amp; direct UPI payment link
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Accept incoming brand sponsorship inquiries without exposing your private email, and share your verified packages.
              </p>
              <Link
                href="/settings/get-paid"
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'sm' }),
                  'w-full font-bold text-xs gap-1.5 shadow-hard-orange'
                )}
              >
                <span>Manage Public Page</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </CardContent>
          </Card>

          {/* Official WhatsApp Business Integration Card */}
          <Card className="border border-emerald-500/30 bg-card shadow-soft overflow-hidden">
            <div className="h-1 bg-[#25D366]" />
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                  <div className="size-5 rounded-md bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                    <svg className="size-3.5 fill-current" viewBox="0 0 24 24">
                      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.5 7 9.71C7 10.93 7.89 12.1 8.01 12.27C8.14 12.44 9.76 14.94 12.24 16C12.83 16.26 13.28 16.41 13.65 16.53C14.24 16.72 14.78 16.69 15.2 16.63C15.68 16.56 16.66 16.03 16.87 15.45C17.07 14.87 17.07 14.37 17.01 14.27C16.95 14.17 16.79 14.11 16.55 13.99C16.3 13.86 15.09 13.27 14.86 13.19C14.64 13.1 14.47 13.06 14.31 13.3C14.15 13.55 13.67 14.11 13.53 14.27C13.38 14.44 13.24 14.46 13 14.34C12.75 14.21 11.97 13.96 11.04 13.13C10.32 12.48 9.83 11.68 9.71 11.44C9.59 11.19 9.7 11.06 9.82 10.94C9.93 10.83 10.07 10.65 10.2 10.5C10.32 10.35 10.36 10.25 10.44 10.08C10.53 9.92 10.48 9.77 10.42 9.65C10.36 9.53 9.87 8.33 9.67 7.84C9.47 7.37 9.27 7.43 9.12 7.43C8.97 7.42 8.81 7.42 8.65 7.42C8.61 7.42 8.57 7.37 8.53 7.33Z" />
                    </svg>
                  </div>
                  WhatsApp Business
                </CardTitle>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-500">
                  Meta WABA
                </span>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Automated payment reminders from your business number
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Connect your official Meta WhatsApp Business number to automatically remind brand finance teams when milestone payments become due.
              </p>
              <Link
                href="/settings/integrations/whatsapp"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'sm' }),
                  'w-full font-bold text-xs gap-1.5 hover:border-emerald-500/40 text-foreground'
                )}
              >
                <span>Manage WhatsApp Business</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </CardContent>
          </Card>

          {/* WhatsApp Assistant Card */}
          <Card className="border-border bg-card shadow-soft">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                <MessageSquare className="size-4 text-emerald-600" />
                WhatsApp Voice Assistant
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Log deals hands-free by speaking into WhatsApp
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Forward brand audio messages or speak a quick voice note in English, Hindi, or Hinglish to automatically log draft deals.
              </p>
              <Link
                href="/settings/whatsapp"
                className={cn(
                  buttonVariants({ variant: 'outline', size: 'sm' }),
                  'w-full font-semibold text-xs gap-1.5 hover:border-emerald-600/40'
                )}
              >
                <span>Configure WhatsApp</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </CardContent>
          </Card>

          {/* Account Security Card */}
          <Card className="border-border shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-600" />
                Data Protection & RLS Isolation
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Enterprise security standards
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted-foreground leading-relaxed">
              <div className="p-3 rounded-lg bg-secondary/60 border border-border space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Database className="size-3 text-muted-foreground" />
                  <span>Row-Level Security Active</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Your deals, invoices, PAN, bank coordinates, and contacts are isolated to your authenticated account ID (<span className="font-mono">{user.id.slice(0, 8)}...</span>).
                </p>
              </div>

              <div className="p-3 rounded-lg bg-secondary/60 border border-border space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <KeyRound className="size-3 text-muted-foreground" />
                  <span>Authenticated Account</span>
                </div>
                <p className="text-[11px] text-muted-foreground font-mono">
                  {user.email}
                </p>
              </div>

              <div className="pt-2 text-[11px] text-muted-foreground">
                Plan tier: <strong className="text-foreground uppercase font-mono">{profile.plan} Plan</strong>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
