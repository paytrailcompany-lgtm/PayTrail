'use client';

import * as React from 'react';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Briefcase,
  Receipt,
  Bell,
  MoreHorizontal,
  Building2,
  MessageSquare,
  Sparkles,
  Settings,
  CreditCard,
  HelpCircle,
  LogOut,
  X,
  ChevronRight,
  Plus,
  Download,
  Share,
} from 'lucide-react';
import { signOutAction } from '@/app/(auth)/actions';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { LocaleSwitcher } from '@/components/shared/locale-switcher';
import { usePwaInstall } from '@/components/providers/pwa-install-provider';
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
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const { mounted, isInstalled, canPrompt, platformInfo, promptInstall } = usePwaInstall();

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
      return () => {
        document.body.style.overflow = '';
      };
    }
    return undefined;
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
  const isRemindersActive = pathname === '/settings' || pathname.startsWith('/settings/whatsapp');
  const isMoreActive =
    sheetOpen ||
    pathname === '/brands' ||
    pathname.startsWith('/brands/') ||
    pathname === '/studio' ||
    pathname.startsWith('/studio/') ||
    pathname.startsWith('/settings/billing') ||
    pathname.startsWith('/settings/integrations/whatsapp') ||
    pathname === '/help';

  // Hide floating Add Deal button on form pages where sticky submit bars sit at bottom
  const hideFab =
    pathname === '/deals/new' ||
    pathname.endsWith('/edit') ||
    pathname === '/invoices/new' ||
    pathname === '/settings' ||
    pathname === '/settings/billing' ||
    pathname === '/settings/get-paid';

  return (
    <>
      {/* 56px Orange Floating Action Button ("Add deal") above Bottom Tab Bar */}
      {!hideFab && (
        <Link
          href="/deals/new"
          aria-label="Add deal"
          className="md:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-40 size-14 rounded-full bg-brand text-brand-foreground shadow-hard-orange flex items-center justify-center transition-transform duration-150 active:scale-95 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background touch-manipulation"
        >
          <Plus className="size-6 stroke-[2.5]" />
        </Link>
      )}

      {/* Fixed Mobile Bottom Tab Bar (5 items: Home, Deals, Invoices, Reminders, More — 64px + safe-area) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 dark:bg-[#0B0B0B]/95 backdrop-blur-xl border-t border-border/80 pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          <Link
            href="/dashboard"
            prefetch={true}
            aria-label="Home"
            aria-current={isHomeActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-1 min-h-[48px] h-full px-1 text-center touch-manipulation transition-colors select-none',
              isHomeActive
                ? 'text-brand font-semibold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            <LayoutDashboard className={cn('size-5', isHomeActive && 'stroke-[2.3]')} />
            <span className="text-xs leading-none">Home</span>
          </Link>

          <Link
            href="/deals"
            prefetch={true}
            aria-label="Deals"
            aria-current={isDealsActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-1 min-h-[48px] h-full px-1 text-center touch-manipulation transition-colors select-none',
              isDealsActive
                ? 'text-brand font-semibold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            <Briefcase className={cn('size-5', isDealsActive && 'stroke-[2.3]')} />
            <span className="text-xs leading-none">Deals</span>
          </Link>

          <Link
            href="/invoices"
            prefetch={true}
            aria-label="Invoices"
            aria-current={isInvoicesActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-1 min-h-[48px] h-full px-1 text-center touch-manipulation transition-colors select-none',
              isInvoicesActive
                ? 'text-brand font-semibold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            <Receipt className={cn('size-5', isInvoicesActive && 'stroke-[2.3]')} />
            <span className="text-xs leading-none">Invoices</span>
          </Link>

          <Link
            href="/settings#reminders"
            prefetch={true}
            aria-label="Reminders"
            aria-current={isRemindersActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-1 min-h-[48px] h-full px-1 text-center touch-manipulation transition-colors select-none',
              isRemindersActive
                ? 'text-brand font-semibold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            <Bell className={cn('size-5', isRemindersActive && 'stroke-[2.3]')} />
            <span className="text-xs leading-none">Reminders</span>
          </Link>

          <button
            type="button"
            aria-label="More navigation options"
            aria-expanded={sheetOpen}
            onClick={() => setSheetOpen((prev) => !prev)}
            className={cn(
              'flex flex-col items-center justify-center gap-1 min-h-[48px] h-full px-1 text-center touch-manipulation transition-colors select-none cursor-pointer',
              isMoreActive
                ? 'text-brand font-semibold'
                : 'text-muted-foreground hover:text-foreground font-medium'
            )}
          >
            <MoreHorizontal className={cn('size-5', isMoreActive && 'stroke-[2.3]')} />
            <span className="text-xs leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* "More" Bottom Sheet */}
      {sheetOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            aria-hidden="true"
            onClick={() => setSheetOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
          />

          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="More navigation and preferences"
            className="relative z-50 w-full max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-card p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-2xl animate-in slide-in-from-bottom duration-200"
          >
            {/* Grab Handle */}
            <div className="h-1 w-10 rounded-full bg-muted-foreground/30 mx-auto mb-4" />

            {/* User Card */}
            <div className="flex items-center justify-between pb-4 border-b border-border gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-11 rounded-full bg-brand/15 border border-brand/35 text-brand font-bold text-base flex items-center justify-center font-display shrink-0">
                  {initial}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-base font-bold text-foreground leading-tight truncate">
                    {displayName}
                  </span>
                  <span className="text-xs text-muted-foreground font-mono truncate">
                    {userHandle}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-brand/10 text-brand border border-brand/30">
                  {profile?.plan || 'Free'}
                </span>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  className="size-11 rounded-xl border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors touch-manipulation cursor-pointer"
                  aria-label="Close sheet"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Primary "More" Sheet Links */}
            <div className="py-3 space-y-1">
              <Link
                href="/settings/integrations/whatsapp"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 min-h-[52px] rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-secondary flex items-center justify-center text-foreground">
                    <MessageSquare className="size-5" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">WhatsApp</span>
                    <span className="text-xs text-muted-foreground">Automated reminders &amp; voice bot</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>

              <Link
                href="/studio"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 min-h-[52px] rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-secondary flex items-center justify-center text-brand">
                    <Sparkles className="size-5" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">Viral Studio</span>
                    <span className="text-xs text-muted-foreground">Hooks, ideas, captions &amp; guides</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>

              <Link
                href="/brands"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 min-h-[52px] rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-secondary flex items-center justify-center text-foreground">
                    <Building2 className="size-5" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">Brands</span>
                    <span className="text-xs text-muted-foreground">Sponsor directory &amp; finance contacts</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>

              <Link
                href="/settings"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 min-h-[52px] rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-secondary flex items-center justify-center text-foreground">
                    <Settings className="size-5" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">Settings</span>
                    <span className="text-xs text-muted-foreground">Tax, bank, reminders &amp; privacy</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>

              <Link
                href="/settings/billing"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 min-h-[52px] rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-secondary flex items-center justify-center text-foreground">
                    <CreditCard className="size-5" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">Billing</span>
                    <span className="text-xs text-muted-foreground">Manage Free, Basic, or Pro plan</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>

              <Link
                href="/help"
                onClick={() => setSheetOpen(false)}
                className="flex items-center justify-between p-3 min-h-[52px] rounded-xl hover:bg-secondary/70 transition-colors text-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-secondary flex items-center justify-center text-foreground">
                    <HelpCircle className="size-5" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-sm font-semibold">Help</span>
                    <span className="text-xs text-muted-foreground">Support desk, WhatsApp &amp; guides</span>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </div>

            {/* Add to Home Screen prompt (Android native or iOS hint) */}
            {mounted && !isInstalled && (
              <div className="py-3 border-t border-border">
                {canPrompt ? (
                  <Button
                    type="button"
                    variant="brand"
                    onClick={async () => {
                      await promptInstall('mobile_more_sheet');
                      setSheetOpen(false);
                    }}
                    className="w-full h-12 rounded-xl font-semibold gap-2 justify-center"
                  >
                    <Download className="size-4" />
                    <span>Add PayTrail to Home Screen</span>
                  </Button>
                ) : (
                  <Link
                    href="/install"
                    onClick={() => setSheetOpen(false)}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-secondary/50 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {platformInfo.platform === 'ios' ? (
                        <Share className="size-4 text-brand shrink-0" />
                      ) : (
                        <Download className="size-4 text-brand shrink-0" />
                      )}
                      <span className="text-xs text-foreground leading-snug">
                        {platformInfo.platform === 'ios'
                          ? 'On iPhone: tap Share → Add to Home Screen'
                          : 'Install PayTrail app on your device'}
                      </span>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                  </Link>
                )}
              </div>
            )}

            {/* Preferences */}
            <div className="py-3 border-t border-border space-y-3">
              <div className="flex items-center justify-between px-1 gap-2">
                <span className="text-sm font-medium text-foreground">Theme</span>
                <ThemeToggle variant="segmented" />
              </div>
              <div className="flex items-center justify-between px-1 gap-2">
                <span className="text-sm font-medium text-foreground">Language</span>
                <LocaleSwitcher variant="pills" />
              </div>
            </div>

            {/* Log out */}
            <div className="pt-3 border-t border-border">
              <form action={signOutAction} className="w-full">
                <Button
                  type="submit"
                  variant="outline"
                  className="w-full h-12 rounded-xl justify-center text-destructive hover:bg-destructive/10 border-destructive/30 gap-2 font-semibold"
                >
                  <LogOut className="size-4" />
                  <span>Log out</span>
                </Button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
