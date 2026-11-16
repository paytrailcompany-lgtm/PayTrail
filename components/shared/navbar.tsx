'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { signOutAction } from '@/app/(auth)/actions';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { LocaleSwitcher } from '@/components/shared/locale-switcher';
import { useLocale } from '@/components/providers/locale-provider';
import {
  LayoutDashboard,
  Building2,
  Briefcase,
  Receipt,
  Sparkles,
  Palette,
  Settings,
  HelpCircle,
  LogOut,
  Menu,
  X,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface NavbarProps {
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

interface NavItem {
  id: 'dashboard' | 'brandsAndContacts' | 'deals' | 'invoices' | 'viralStudio' | 'designSystem';
  label: string;
  shortLabel: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isStudio?: boolean;
  isActive: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    href: '/dashboard',
    icon: LayoutDashboard,
    isActive: (pathname: string) => pathname === '/dashboard',
  },
  {
    id: 'brandsAndContacts',
    label: 'Brands & Contacts',
    shortLabel: 'Brands',
    href: '/brands',
    icon: Building2,
    isActive: (pathname: string) => pathname === '/brands' || pathname.startsWith('/brands/'),
  },
  {
    id: 'deals',
    label: 'Deals',
    shortLabel: 'Deals',
    href: '/deals',
    icon: Briefcase,
    isActive: (pathname: string) => pathname === '/deals' || pathname.startsWith('/deals/'),
  },
  {
    id: 'invoices',
    label: 'Invoices',
    shortLabel: 'Invoices',
    href: '/invoices',
    icon: Receipt,
    isActive: (pathname: string) => pathname === '/invoices' || pathname.startsWith('/invoices/'),
  },
  {
    id: 'viralStudio',
    label: 'Viral Studio',
    shortLabel: 'Studio',
    href: '/studio',
    icon: Sparkles,
    isStudio: true,
    isActive: (pathname: string) => pathname === '/studio' || pathname.startsWith('/studio/'),
  },
  {
    id: 'designSystem',
    label: 'Design System',
    shortLabel: 'Design',
    href: '/design-system',
    icon: Palette,
    isActive: (pathname: string) => pathname === '/design-system',
  },
];

const VISIBLE_NAV_ITEMS: NavItem[] = NAV_ITEMS.filter(
  (item) => item.id !== 'designSystem' || process.env.NODE_ENV !== 'production'
);

export function Navbar({ user, profile }: NavbarProps) {
  const pathname = usePathname();
  const { t } = useLocale();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auto-close mobile drawer whenever route changes
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileMenuOpen(false);
  }

  const displayName =
    profile?.business_name || profile?.full_name || user.email?.split('@')[0] || 'Creator';
  const initial = (profile?.full_name || profile?.business_name || displayName)
    .charAt(0)
    .toUpperCase();
  const userHandle = profile?.handle
    ? `@${profile.handle}`
    : user.email
    ? `@${user.email.split('@')[0]}`
    : '@creator';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 dark:border-white/[0.08] bg-card/85 dark:bg-[#0B0B0B]/85 backdrop-blur-xl transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* ========================================================================= */}
        {/* A. Brand Section (Left)                                                   */}
        {/* ========================================================================= */}
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 group transition-opacity hover:opacity-95 shrink-0 select-none"
        >
          {/* Refined Monogram Badge */}
          <div className="size-8 rounded-lg bg-white border border-black/10 dark:border-white/15 shadow-xs flex items-center justify-center p-0.5 transition-transform duration-200 group-hover:scale-105 overflow-hidden">
            <Image
              src="/images/logo-mark.webp"
              alt="PayTrail Logo"
              width={28}
              height={28}
              priority
              className="w-full h-full object-contain"
            />
          </div>

          {/* Brand Typography */}
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-bold tracking-tight text-foreground leading-none">
                Pay<span className="text-brand">Trail</span>
              </span>
              <span className="size-1 rounded-full bg-brand" />
            </div>
            <span className="text-[9px] font-mono font-bold tracking-[0.18em] text-muted-foreground uppercase mt-0.5 leading-none">
              Creator Finance
            </span>
          </div>
        </Link>

        {/* ========================================================================= */}
        {/* B. Main Navigation (Center Segmented Bar)                                 */}
        {/* ========================================================================= */}
        <nav
          aria-label="Main Navigation"
          className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-secondary/40 dark:bg-white/[0.03] border border-border/60 dark:border-white/[0.06] shadow-xs"
        >
          {VISIBLE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.isActive(pathname);

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={cn(
                  'group relative flex items-center gap-1.5 lg:gap-2 px-2.5 lg:px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap select-none',
                  active
                    ? 'bg-card dark:bg-[#181818] text-foreground font-semibold shadow-xs border border-border/80 dark:border-white/[0.1]'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70 dark:hover:bg-white/[0.04]'
                )}
              >
                <Icon
                  className={cn(
                    'size-3.5 transition-colors duration-150',
                    active
                      ? 'text-brand'
                      : 'text-muted-foreground group-hover:text-foreground'
                  )}
                />
                <span className="hidden lg:inline">{t(`nav.${item.id}`) || item.label}</span>
                <span className="inline lg:hidden">{item.shortLabel}</span>

                {/* Studio Pill Indicator */}
                {item.isStudio && (
                  <span
                    className={cn(
                      'hidden xl:inline-block ml-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-widest leading-none border transition-colors',
                      active
                        ? 'bg-brand text-brand-foreground border-transparent shadow-xs'
                        : 'bg-brand/10 text-brand border-brand/30 dark:bg-brand/15 dark:border-brand/40'
                    )}
                  >
                    {t('nav.studioPill') || 'STUDIO'}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* ========================================================================= */}
        {/* C. Right-Side Utility Section                                             */}
        {/* ========================================================================= */}
        <div className="flex items-center gap-2 shrink-0">
          {/* 1. Language / Locale Switcher */}
          <LocaleSwitcher variant="dropdown" />

          {/* 2. Display / Theme Mode Toggle */}
          <ThemeToggle variant="dropdown" />

          {/* 3. Vertical Divider */}
          <div className="hidden sm:block h-5 w-px bg-border/70 dark:bg-white/[0.08] mx-0.5" />

          {/* 3. User Avatar & Identity (Links to Settings) */}
          <Link
            href="/settings"
            className="group flex items-center gap-2.5 px-2 py-1 rounded-lg hover:bg-secondary/70 dark:hover:bg-white/[0.04] transition-colors"
            title="Account Settings & Tax Profile"
          >
            <div className="size-8 rounded-full bg-brand-tint dark:bg-brand/15 border border-brand/30 dark:border-brand/40 text-brand-dark dark:text-brand font-bold text-xs flex items-center justify-center font-display shadow-xs ring-1 ring-border/30 group-hover:scale-105 transition-transform">
              {initial}
            </div>

            <div className="hidden lg:flex flex-col text-left">
              <span className="text-xs font-semibold text-foreground tracking-tight max-w-[120px] truncate leading-tight group-hover:text-brand-dark dark:group-hover:text-foreground transition-colors">
                {displayName}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono leading-none mt-0.5 max-w-[120px] truncate">
                {userHandle}
              </span>
            </div>
          </Link>

          {/* 4. Help & Support Action Button */}
          <Link
            href="/help"
            className="hidden sm:flex size-8 rounded-lg border border-border/60 dark:border-white/[0.08] bg-secondary/30 dark:bg-white/[0.02] hover:bg-secondary dark:hover:bg-white/[0.08] text-muted-foreground hover:text-foreground items-center justify-center transition-colors"
            title="Help & Support Center"
            aria-label="Help & Support Center"
          >
            <HelpCircle className="size-4" />
          </Link>

          {/* 5. Settings Quick Action Button */}
          <Link
            href="/settings"
            className="hidden sm:flex size-8 rounded-lg border border-border/60 dark:border-white/[0.08] bg-secondary/30 dark:bg-white/[0.02] hover:bg-secondary dark:hover:bg-white/[0.08] text-muted-foreground hover:text-foreground items-center justify-center transition-colors"
            title="Settings & Automated Reminder Rules"
            aria-label="Settings"
          >
            <Settings className="size-4" />
          </Link>

          {/* 5. Sign Out Action Button */}
          <form action={signOutAction} className="hidden md:inline-flex">
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 gap-1.5 font-medium transition-colors"
              title="Sign out of PayTrail"
            >
              <LogOut className="size-3.5" />
              <span className="hidden xl:inline">Sign out</span>
            </Button>
          </form>

          {/* 6. Mobile Hamburger Button (< md screens) */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden size-11 sm:size-8 rounded-lg border border-border/70 dark:border-white/[0.08] bg-secondary/50 dark:bg-white/[0.03] text-foreground flex items-center justify-center hover:bg-secondary transition-colors ml-1 touch-manipulation"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* D. Responsive Mobile Drawer (< md screens)                                 */}
      {/* ========================================================================= */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-border/80 dark:border-white/[0.08] bg-card/95 dark:bg-[#0B0B0B]/95 backdrop-blur-xl px-4 py-4 space-y-4 shadow-xl animate-in fade-in slide-in-from-top-2 duration-150">
          {/* User Account Overview Card */}
          <div className="p-3 rounded-xl bg-secondary/40 dark:bg-white/[0.03] border border-border/60 dark:border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="size-9 rounded-full bg-brand-tint dark:bg-brand/15 border border-brand/30 dark:border-brand/40 text-brand-dark dark:text-brand font-bold text-xs flex items-center justify-center font-display">
                {initial}
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-foreground">
                  {displayName}
                </span>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {userHandle}
                </span>
              </div>
            </div>

            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand/10 text-brand border border-brand/30">
              {profile?.plan || 'Free'} Plan
            </span>
          </div>

          {/* Mobile Vertical Navigation List */}
          <nav className="flex flex-col space-y-1">
            {VISIBLE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.isActive(pathname);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-colors',
                    active
                      ? 'bg-secondary dark:bg-white/[0.06] text-foreground font-semibold border-l-2 border-brand'
                      : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50 dark:hover:bg-white/[0.03]'
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className={cn('size-4', active ? 'text-brand' : 'text-muted-foreground')} />
                    <span>{t(`nav.${item.id}`) || item.label}</span>
                  </div>

                  {item.isStudio ? (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-widest bg-brand/15 text-brand border border-brand/30">
                      {t('nav.studioPill') || 'STUDIO'}
                    </span>
                  ) : (
                    <ChevronRight className="size-3.5 text-muted-foreground/60" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Mobile Footer Utilities */}
          <div className="pt-2 border-t border-border/60 dark:border-white/[0.06] flex items-center justify-between">
            <Link
              href="/settings"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <Settings className="size-3.5" />
              <span>{t('nav.settings') || 'Settings'}</span>
            </Link>

            <form action={signOutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground hover:text-destructive gap-1.5 h-8 px-2"
              >
                <LogOut className="size-3.5" />
                <span>{t('nav.signOut') || 'Sign out'}</span>
              </Button>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
