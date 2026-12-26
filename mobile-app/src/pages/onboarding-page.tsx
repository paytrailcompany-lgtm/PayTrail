import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@mobile/auth/auth-context';
import { getSupabaseClient } from '@mobile/lib/supabase';
import { updateCreatorProfile } from '@mobile/lib/queries';
import { BrandLogo } from '@mobile/components/brand-logo';
import { ErrorBanner, Field } from '@mobile/components/ui-helpers';

export function OnboardingPage() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = React.useState(
    profile?.full_name || String(user?.user_metadata?.full_name || '')
  );
  const [handle, setHandle] = React.useState(profile?.handle || '');
  const [businessName, setBusinessName] = React.useState(profile?.business_name || '');
  const [pan, setPan] = React.useState(profile?.pan || '');
  const [gstin, setGstin] = React.useState(profile?.gstin || '');
  const [upiId, setUpiId] = React.useState(profile?.upi_id || '');
  const [address, setAddress] = React.useState(profile?.address || '');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setError(null);

    if (!fullName.trim() || !handle.trim() || !businessName.trim()) {
      setError('Full name, handle, and business name are required.');
      return;
    }

    setSaving(true);
    try {
      await updateCreatorProfile(supabase, user.id, {
        full_name: fullName,
        handle,
        business_name: businessName,
        pan,
        gstin: gstin.trim() || null,
        address,
        upi_id: upiId,
        onboarding_completed: true,
      });
      await refreshProfile();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your profile.');
      setSaving(false);
    }
  };

  return (
    <div className="min-h-dvh bg-background text-foreground px-4 py-8 pt-safe pb-safe">
      <div className="max-w-md mx-auto space-y-5">
        <div className="text-center space-y-2">
          <BrandLogo size="md" />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand/15 text-brand-dark dark:text-brand text-[11px] font-semibold">
            <Sparkles className="size-3" />
            Creator Setup
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Set up your PayTrail profile
          </h1>
          <p className="text-xs text-muted-foreground">
            Used on your GST invoices, Bills of Supply, and UPI QR codes.
          </p>
        </div>

        <Card variant="neo" className="p-5">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && <ErrorBanner message={error} />}

            <Field label="Full name" required>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Sharma"
                required
              />
            </Field>

            <Field label="Creator handle" required hint="Letters, numbers, underscores">
              <Input
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="aaravcreates"
                required
              />
            </Field>

            <Field label="Business / legal name" required>
              <Input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Aarav Media Studio"
                required
              />
            </Field>

            <Field label="Primary UPI ID" hint="Used for scannable invoice QR codes">
              <Input
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="aarav@okhdfcbank"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="PAN">
                <Input
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                  maxLength={10}
                />
              </Field>
              <Field label="GSTIN (optional)">
                <Input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="Optional"
                  maxLength={15}
                />
              </Field>
            </div>

            <Field label="Billing address">
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Mumbai, Maharashtra"
              />
            </Field>

            <Button type="submit" variant="brand" size="lg" className="w-full" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              <span>{saving ? 'Saving…' : 'Complete setup'}</span>
            </Button>

            <button
              type="button"
              onClick={() => void signOut()}
              className="w-full text-center text-xs text-muted-foreground hover:text-foreground pt-1"
            >
              Sign out instead
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
