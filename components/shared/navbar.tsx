import Link from 'next/link';
import Image from 'next/image';
import { signOutAction } from '@/app/(auth)/actions';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { LogOut, Settings, Palette, Sparkles } from 'lucide-react';

interface NavbarProps {
  user: {
    email?: string;
  };
  profile?: {
    full_name: string;
    business_name: string;
    handle: string;
    plan: string;
  } | null;
}

export function Navbar({ user, profile }: NavbarProps) {
  const displayName = profile?.full_name || user.email?.split('@')[0] || 'Creator';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 w-full border-b-2 border-foreground/15 bg-card/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left: Brand Logo & Navigation */}
        <div className="flex items-center gap-8">
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <div className="size-9 rounded-xl bg-white border-2 border-foreground shadow-hard flex items-center justify-center p-0.5 group-hover:-translate-y-0.5 transition-transform overflow-hidden">
              <Image
                src="/images/logo-mark.webp"
                alt="PayTrail Logo"
                width={32}
                height={32}
                priority
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-base font-bold tracking-tight text-foreground leading-none flex items-center gap-1.5">
                PayTrail
                <span className="size-1.5 rounded-full bg-brand" />
              </span>
              <span className="text-[10px] text-muted-foreground font-mono tracking-wider uppercase mt-0.5">
                Creator Finance
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1.5">
            <Link
              href="/dashboard"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-secondary transition-colors"
            >
              Dashboard
            </Link>
            <Link
              href="/brands"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-secondary transition-colors"
            >
              Brands & Contacts
            </Link>
            <Link
              href="/deals"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-secondary transition-colors"
            >
              Deals
            </Link>
            <Link
              href="/invoices"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-secondary transition-colors"
            >
              Invoices
            </Link>
            <Link
              href="/studio"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-secondary transition-colors flex items-center gap-1.5"
            >
              <Sparkles className="size-3.5 text-brand" />
              <span>Viral Studio</span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-brand text-brand-foreground uppercase tracking-wider leading-none">
                Studio
              </span>
            </Link>
            <Link
              href="/settings"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-foreground/80 hover:text-foreground hover:bg-secondary transition-colors"
            >
              Settings
            </Link>
            <Link
              href="/design-system"
              className="px-2.5 py-1 rounded-md text-[11px] font-mono font-medium text-brand-dark bg-brand-tint border border-brand/30 hover:bg-brand/20 transition-colors flex items-center gap-1"
            >
              <Palette className="size-3" />
              Design System
            </Link>
          </nav>
        </div>

        {/* Right: Profile & Action Controls */}
        <div className="flex items-center gap-2.5">
          <ThemeToggle variant="dropdown" />

          <div className="flex items-center gap-2.5 pl-2.5 border-l-2 border-border">
            <div className="size-8 rounded-full bg-brand-tint border-2 border-foreground/20 flex items-center justify-center text-xs font-bold text-foreground">
              {initial}
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-bold text-foreground leading-tight">
                {profile?.business_name || displayName}
              </span>
              {profile?.handle && (
                <span className="text-[10px] text-muted-foreground font-mono leading-none mt-0.5">
                  @{profile.handle}
                </span>
              )}
            </div>
          </div>

          <Link
            href="/settings"
            className="size-8 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            title="Settings & Tax Profile"
          >
            <Settings className="size-4" />
          </Link>

          <form action={signOutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground hover:text-destructive gap-1 px-2.5"
            >
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
