import * as React from 'react';
import { Loader2, LogOut, Monitor, Moon, ShieldCheck, Smartphone, Sun } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import { updateCreatorProfile } from '@mobile/lib/queries';
import { useMobileTheme, type ThemeMode } from '@mobile/lib/theme';
import { ErrorBanner, Field, SuccessBanner } from '@mobile/components/ui-helpers';

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

export function SettingsPage() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { theme, setTheme } = useMobileTheme();

  const [fullName, setFullName] = React.useState(profile?.full_name || '');
  const [handle, setHandle] = React.useState(profile?.handle || '');
  const [businessName, setBusinessName] = React.useState(profile?.business_name || '');
  const [pan, setPan] = React.useState(profile?.pan || '');
  const [gstin, setGstin] = React.useState(profile?.gstin || '');
  const [upiId, setUpiId] = React.useState(profile?.upi_id || '');
  const [address, setAddress] = React.useState(profile?.address || '');
  const [saving, setSaving] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || '');
    setHandle(profile.handle || '');
    setBusinessName(profile.business_name || '');
    setPan(profile.pan || '');
    setGstin(profile.gstin || '');
    setUpiId(profile.upi_id || '');
    setAddress(profile.address || '');
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateCreatorProfile(supabase, user.id, {
        full_name: fullName,
        handle,
        business_name: businessName,
        pan,
        gstin: gstin.trim() || null,
        address,
        upi_id: upiId,
      });
      await refreshProfile();
      setNotice('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>

      <Card variant="neo" className="p-4 gap-3">
        <div className="flex items-center gap-3">
          <div className="size-11 rounded-xl bg-brand/15 text-brand flex items-center justify-center font-display font-bold text-lg">
            {(profile?.full_name || user?.email || 'P').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-sm truncate">
              {profile?.full_name || 'Creator account'}
            </p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
          <Badge variant="outline" className="text-[11px] shrink-0 capitalize">
            <ShieldCheck className="size-3 text-emerald-500" />
            {profile?.plan || 'free'}
          </Badge>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2 border-t border-border/80">
          <Smartphone className="size-3.5 shrink-0" />
          <span>Local-bundle Android app · Supabase RLS</span>
        </div>
      </Card>

      <Card className="p-4">
        <form onSubmit={handleSave} className="space-y-3.5">
          <p className="font-display text-sm font-bold">Profile &amp; Invoice Details</p>
          {error && <ErrorBanner message={error} />}
          {notice && <SuccessBanner message={notice} />}

          <Field label="Full name" required>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </Field>
          <Field label="Handle" required>
            <Input value={handle} onChange={(e) => setHandle(e.target.value)} required />
          </Field>
          <Field label="Business / legal name" required>
            <Input value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
          </Field>
          <Field label="Primary UPI ID" hint="Shown as QR code on invoices">
            <Input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="name@upi" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="PAN">
              <Input
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                maxLength={10}
              />
            </Field>
            <Field label="GSTIN (optional)">
              <Input
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                maxLength={15}
              />
            </Field>
          </div>
          <Field label="Billing address">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </Field>

          <Button type="submit" variant="brand" size="default" className="w-full" disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            Save profile
          </Button>
        </form>
      </Card>

      <Card className="p-4 gap-3">
        <p className="font-display text-sm font-bold">Appearance</p>
        <div className="grid grid-cols-3 gap-2">
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={cn(
                  'min-h-[44px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors touch-manipulation',
                  active
                    ? 'border-brand bg-brand/15 text-brand-dark dark:text-brand'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="size-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <Button
        type="button"
        variant="destructive"
        size="lg"
        className="w-full"
        onClick={handleSignOut}
        disabled={signingOut}
      >
        <LogOut className="size-4" />
        <span>{signingOut ? 'Signing out…' : 'Sign out'}</span>
      </Button>
    </div>
  );
}
