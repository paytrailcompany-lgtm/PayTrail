import * as React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useAuth } from '@mobile/auth/auth-context';
import { BrandLogo } from './brand-logo';

export function ConfigMissingScreen() {
  return (
    <div className="min-h-dvh flex items-center justify-center p-5 bg-background text-foreground">
      <Card variant="neo" className="w-full max-w-md space-y-4">
        <BrandLogo />
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-sm">
          <AlertTriangle className="size-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Supabase config required</p>
            <p className="text-xs leading-relaxed opacity-90">
              This build is missing public Supabase keys. Set{' '}
              <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> (see{' '}
              <code className="font-mono">mobile-app/.env.example</code>) and rebuild.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function AppLoadingScreen({ label = 'Loading PayTrail…' }: { label?: string }) {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-4 bg-background text-foreground p-6">
      <BrandLogo size="lg" showWordmark={false} />
      <div className="flex items-center gap-2 text-sm text-muted-foreground font-medium">
        <Loader2 className="size-4 animate-spin text-brand" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export function RequireAuth() {
  const { configMissing, loading, user } = useAuth();

  if (configMissing) return <ConfigMissingScreen />;
  if (loading) return <AppLoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;

  return <Outlet />;
}

export function RequireOnboarded() {
  const { profile, loading } = useAuth();

  if (loading) return <AppLoadingScreen />;
  if (!profile || !profile.onboarding_completed) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}

export function RedirectIfAuthed() {
  const { configMissing, loading, user } = useAuth();

  if (configMissing) return <ConfigMissingScreen />;
  if (loading) return <AppLoadingScreen />;
  if (user) return <Navigate to="/dashboard" replace />;

  return <Outlet />;
}
