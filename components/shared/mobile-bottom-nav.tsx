'use client';

import * as React from 'react';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Briefcase,
  Receipt,
  Sparkles,
  MoreHorizontal,
  Building2,
  Settings,
  CreditCard,
  Palette,
  Wrench,
  HelpCircle,
  LogOut,
  X,
  ChevronRight,
} from 'lucide-react';
import { signOutAction } from '@/app/(auth)/actions';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { LocaleSwitcher } from '@/components/shared/locale-switcher';
import { useLocale } from '@/components/providers/locale-provider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface MobileBottomNavProps {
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

export function MobileBottomNav({ user, profile }: MobileBottomNavProps) {
  const pathname = usePathname();
  const { t } = useLocale();
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);

  // Close sheet when route changes
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setSheetOpen(false);
  }

  // Lock body scroll when sheet is open
  useEffect(() => {
    if (sheetOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [sheetOpen]);

  // Close sheet on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && sheetOpen) {
        setSheetOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sheetOpen]);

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

  const isHomeActive = pathname === '/dashboard';
  const isDealsActive = pathname === '/deals' || pathname.startsWith('/deals/');
  const isInvoicesActive = pathname === '/invoices' || pathname.startsWith('/invoices/');
  const isStudioActive = pathname === '/studio' || pathname.startsWith('/studio/');
  const isMoreActive =
    sheetOpen ||
    pathname === '/brands' ||
    pathname.startsWith('/brands/') ||
    pathname === '/settings' ||
    pathname.startsWith('/settings/') ||
    pathname === '/design-system' ||
    pathname === '/tools';

  return (
    <>
      {/* Fixed Mobile Bottom Tab Bar (< md screens only) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 dark:bg-[#0B0B0B]/95 backdrop-blur-xl border-t border-border/80 dark:border-white/[0.08] pb-[env(safe-area-inset-bottom,0px)] shadow-lg"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          {/* 1. Home */}
          <Link
            href="/dashboard"
            prefetch={true}
            aria-label="Dashboard"
            aria-current={isHomeActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-1 h-full py-1 text-center touch-manipulation transition-colors select-none',
              isHomeActive
                ? 'text-brand font-bold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            <div className="relative">
              <LayoutDashboard className={cn('size-5', isHomeActive ? 'text-brand stroke-[2.2]' : '')} />
              {isHomeActive && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 size-1 rounded-full bg-brand" />
              )}
            </div>
            <span className="text-[10px] tracking-tight leading-none">Home</span>
          </Link>

          {/* 2. Deals */}
          <Link
            href="/deals"
            prefetch={true}
            aria-label="Deals"
            aria-current={isDealsActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-1 h-full py-1 text-center touch-manipulation transition-colors select-none',
              isDealsActive
                ? 'text-brand font-bold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            <div className="relative">
              <Briefcase className={cn('size-5', isDealsActive ? 'text-brand stroke-[2.2]' : '')} />
              {isDealsActive && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 size-1 rounded-full bg-brand" />
              )}
            </div>
            <span className="text-[10px] tracking-tight leading-none">Deals</span>
          </Link>

          {/* 3. Invoices */}
          <Link
            href="/invoices"
            prefetch={true}
            aria-label="Invoices"
            aria-current={isInvoicesActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-1 h-full py-1 text-center touch-manipulation transition-colors select-none',
              isInvoicesActive
                ? 'text-brand font-bold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            <div className="relative">
              <Receipt className={cn('size-5', isInvoicesActive ? 'text-brand stroke-[2.2]' : '')} />
              {isInvoicesActive && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 size-1 rounded-full bg-brand" />
              )}
            </div>
            <span className="text-[10px] tracking-tight leading-none">Invoices</span>
          </Link>

          {/* 4. Studio */}
          <Link
            href="/studio"
            prefetch={true}
            aria-label="Viral Studio"
            aria-current={isStudioActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-1 h-full py-1 text-center touch-manipulation transition-colors select-none',
              isStudioActive
                ? 'text-brand font-bold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            <div className="relative">
              <Sparkles className={cn('size-5', isStudioActive ? 'text-brand stroke-[2.2]' : '')} />
              <span className="absolute -top-1 -right-1 size-2 rounded-full bg-brand" />
              {isStudioActive && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 size-1 rounded-full bg-brand" />
              )}
            </div>
            <span className="text-[10px] tracking-tight leading-none">Studio</span>
          </Link>

          {/* 5. More (Sheet Toggle) */}
          <button
            type="button"
            aria-label="More navigation options"
            aria-expanded={sheetOpen}
            onClick={() => setSheetOpen((prev) => !prev)}
            className={cn(
              'flex flex-col items-center justify-center gap-1 h-full py-1 text-center touch-manipulation transition-colors select-none',
              isMoreActive
                ? 'text-brand font-bold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            <div className="relative">
              <MoreHorizontal className={cn('size-5', isMoreActive ? 'text-brand stroke-[2.2]' : '')} />
              {isMoreActive && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 size-1 rounded-full bg-brand" />
              )}
            </div>
            <span className="text-[10px] tracking-tight leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* "More" Bottom Sheet Modal */}
      {sheetOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
          {/* Backdrop */}
          <div
            aria-hidden="true"
            onClick={() => setSheetOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
          />

          {/* Sheet Container */}
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="More navigation and preferences"
            className="relative z-50 w-full max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t-2 border-foreground bg-card p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-2xl animate-in slide-in-from-bottom duration-200"
          >
            {/* Grab Handle */}
            <div className="h-1.5 w-12 rounded-full bg-muted-foreground/30 mx-auto mb-4" />

            {/* Header / User Card */}
            <div className="flex items-center justify-between pb-4 border-b border-border/80">
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-full bg-brand-tint dark:bg-brand/15 border border-brand/30 dark:border-brand/40 text-brand-dark dark:text-brand font-bold text-base flex items-center justify-center font-display shadow-xs">
                  {initial}
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-foreground leading-tight">
                    {displayName}
                  </span>
                  <span className="text-xs text-muted-foreground font-mono">
                    {userHandle}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand/10 text-brand border border-brand/30">
                  {profile?.plan || 'Free'}
                </span>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  className="size-11 rounded-xl border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors touch-manipulation"
                  aria-label="Close sheet"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Nav Links Grid */}
            <div className="py-4 space-y-1">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground px-2 py-1">
                Apps & Features
              </div>

              <Link
                href="/brands"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-secondary flex items-center justify-center text-foreground">
                    <Building2 className="size-4" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">Brands & Contacts</span>
                    <span className="text-xs text-muted-foreground">Manage client directories & finance POCs</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground/60" />
              </Link>

              <Link
                href="/settings"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-secondary flex items-center justify-center text-foreground">
                    <Settings className="size-4" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">Settings & Reminders</span>
                    <span className="text-xs text-muted-foreground">WhatsApp rules, PAN/GST, & bank payout details</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground/60" />
              </Link>

              <Link
                href="/settings?tab=billing"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-secondary flex items-center justify-center text-foreground">
                    <CreditCard className="size-4" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">Subscription & Billing</span>
                    <span className="text-xs text-muted-foreground">Manage Free, Basic, or Pro tier</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground/60" />
              </Link>

              <Link
                href="/help"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-secondary flex items-center justify-center text-foreground">
                    <HelpCircle className="size-4 text-brand" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">Help &amp; Support</span>
                    <span className="text-xs text-muted-foreground">Contact desk, WhatsApp, FAQs &amp; guides</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground/60" />
              </Link>

              <Link
                href="/tools"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-secondary flex items-center justify-center text-foreground">
                    <Wrench className="size-4" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">Free Utilities</span>
                    <span className="text-xs text-muted-foreground">GST & TDS calculators, invoice maker</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground/60" />
              </Link>

              {process.env.NODE_ENV !== 'production' && (
                <Link
                  href="/design-system"
                  onClick={() => setSheetOpen(false)}
                  className="flex items-center justify-between p-3 rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
                >
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-lg bg-secondary flex items-center justify-center text-foreground">
                      <Palette className="size-4" />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="text-sm font-semibold">Design System</span>
                      <span className="text-xs text-muted-foreground">Component library & style tokens</span>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground/60" />
                </Link>
              )}
            </div>

            {/* Preferences Section */}
            <div className="pt-4 border-t border-border/80 space-y-3">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground px-2">
                Preferences
              </div>

              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-xs font-semibold text-foreground">Color Theme</span>
                <ThemeToggle variant="segmented" />
              </div>

              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-xs font-semibold text-foreground">Language</span>
                <LocaleSwitcher variant="pills" />
              </div>
            </div>

            {/* Sign Out Action */}
            <div className="pt-4 mt-2 border-t border-border/80">
              <form action={signOutAction} className="w-full">
                <Button
                  type="submit"
                  variant="outline"
                  size="default"
                  className="w-full justify-center text-destructive hover:bg-destructive/10 border-destructive/30 gap-2 font-semibold"
                >
                  <LogOut className="size-4" />
                  <span>Sign out of PayTrail</span>
                </Button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
