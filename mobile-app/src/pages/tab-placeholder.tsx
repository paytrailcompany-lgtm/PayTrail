import * as React from 'react';
import { LogOut, ShieldCheck, Smartphone, Sun, Moon, Monitor } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@mobile/auth/auth-context';
import { useMobileTheme, type ThemeMode } from '@mobile/lib/theme';
import { cn } from '@/lib/utils';

interface TabPlaceholderProps {
  title: string;
  description: string;
  phaseNote: string;
  icon: React.ComponentType<{ className?: string }>;
}

/**
 * Clean Phase 1 shell screen — zero mock or fake financial data.
 * Replaced with live Supabase RLS-backed views in Phase 2.
 */
export function TabPlaceholder({
  title,
  description,
  phaseNote,
  icon: Icon,
}: TabPlaceholderProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
        <Badge variant="outline" className="text-[11px]">
          Phase 2
        </Badge>
      </div>

      <Card variant="neo" className="p-6 items-start gap-3">
        <div className="size-11 rounded-xl bg-brand/15 text-brand flex items-center justify-center">
          <Icon className="size-5" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-base font-bold">{description}</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">{phaseNote}</p>
        </div>
      </Card>
    </div>
  );
}

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

export function SettingsShellPage() {
  const { user, profile, signOut } = useAuth();
  const { theme, setTheme } = useMobileTheme();
  const [signingOut, setSigningOut] = React.useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>

      <Card variant="neo" className="p-5 gap-3">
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
          <Badge variant="outline" className="text-[11px] shrink-0">
            <ShieldCheck className="size-3 text-emerald-500" />
            Live
          </Badge>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2 border-t border-border/80">
          <Smartphone className="size-3.5 shrink-0" />
          <span>Running locally bundled PayTrail Android shell</span>
        </div>
      </Card>

      <Card className="p-5 gap-3">
        <p className="text-sm font-semibold">Appearance</p>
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
