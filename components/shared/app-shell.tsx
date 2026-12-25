'use client';

import * as React from 'react';
import { useState, useEffect, useMemo, useRef, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { signOutAction } from '@/app/(auth)/actions';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { LocaleSwitcher } from '@/components/shared/locale-switcher';
import { Button } from '@/components/ui/button';
import {
  LayoutDashboard,
  Briefcase,
  Building2,
  Receipt,
  Bell,
  MessageSquare,
  Sparkles,
  Settings,
  CreditCard,
  HelpCircle,
  LogOut,
  Menu,
  X,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  Zap,
  ArrowUpRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AppShellProps {
  user: {
    id?: string;
    email?: string;
  };
  profile: {
    full_name: string;
    business_name: string;
    handle: string;
    plan: string;
  };
  children: React.ReactNode;
}

interface SidebarNavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  match: (pathname: string) => boolean;
}

interface SidebarGroup {
  label: string;
  items: SidebarNavItem[];
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    label: 'Workspace',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        match: (p) => p === '/dashboard',
      },
      {
        id: 'deals',
        label: 'Deals',
        href: '/deals',
        icon: Briefcase,
        match: (p) => p === '/deals' || p.startsWith('/deals/'),
      },
      {
        id: 'brands',
        label: 'Brands',
        href: '/brands',
        icon: Building2,
        match: (p) => p === '/brands' || p.startsWith('/brands/'),
      },
      {
        id: 'invoices',
        label: 'Invoices',
        href: '/invoices',
        icon: Receipt,
        match: (p) => p === '/invoices' || p.startsWith('/invoices/'),
      },
    ],
  },
  {
    label: 'Automation',
    items: [
      {
        id: 'reminders',
        label: 'Reminders',
        href: '/settings#reminders',
        icon: Bell,
        match: () => false,
      },
      {
        id: 'whatsapp',
        label: 'WhatsApp',
        href: '/settings/integrations/whatsapp',
        icon: MessageSquare,
        match: (p) =>
          p === '/settings/whatsapp' || p.startsWith('/settings/integrations/whatsapp'),
      },
    ],
  },
  {
    label: 'Growth',
    items: [
      {
        id: 'studio',
        label: 'Viral Studio',
        href: '/studio',
        icon: Sparkles,
        match: (p) => p === '/studio' || p.startsWith('/studio/'),
      },
    ],
  },
  {
    label: 'Account',
    items: [
      {
        id: 'settings',
        label: 'Settings',
        href: '/settings',
        icon: Settings,
        match: (p) =>
          p === '/settings' ||
          p === '/settings/billing' ||
          p === '/settings/get-paid' ||
          p === '/privacy-center',
      },
      {
        id: 'help',
        label: 'Help',
        href: '/help',
        icon: HelpCircle,
        match: (p) => p === '/help',
      },
    ],
  },
];

const QUICK_JUMP_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', group: 'Workspace' },
  { label: 'Deals & Campaigns', href: '/deals', group: 'Workspace' },
  { label: 'Log New Deal', href: '/deals/new', group: 'Workspace' },
  { label: 'Brands Directory', href: '/brands', group: 'Workspace' },
  { label: 'Invoices', href: '/invoices', group: 'Workspace' },
  { label: 'Create Invoice', href: '/invoices/new', group: 'Workspace' },
  { label: 'WhatsApp Business', href: '/settings/integrations/whatsapp', group: 'Automation' },
  { label: 'WhatsApp Voice Assistant', href: '/settings/whatsapp', group: 'Automation' },
  { label: 'Reminder Rules', href: '/settings#reminders', group: 'Automation' },
  { label: 'Viral Studio', href: '/studio', group: 'Growth' },
  { label: 'Settings', href: '/settings', group: 'Account' },
  { label: 'Subscription & Billing', href: '/settings/billing', group: 'Account' },
  { label: 'Get Paid Public Page', href: '/settings/get-paid', group: 'Account' },
  { label: 'Privacy Center', href: '/privacy-center', group: 'Account' },
  { label: 'Help & Support', href: '/help', group: 'Account' },
];

interface BreadcrumbPart {
  label: string;
  href?: string;
}

function getPageMeta(pathname: string): { title: string; crumbs: BreadcrumbPart[] } {
  if (pathname === '/dashboard') {
    return { title: 'Dashboard', crumbs: [{ label: 'PayTrail' }, { label: 'Dashboard' }] };
  }
  if (pathname === '/deals') {
    return { title: 'Deals', crumbs: [{ label: 'Workspace', href: '/dashboard' }, { label: 'Deals' }] };
  }
  if (pathname === '/deals/new') {
    return { title: 'New Deal', crumbs: [{ label: 'Deals', href: '/deals' }, { label: 'New Deal' }] };
  }
  if (pathname.startsWith('/deals/') && pathname.endsWith('/edit')) {
    return { title: 'Edit Deal', crumbs: [{ label: 'Deals', href: '/deals' }, { label: 'Edit' }] };
  }
  if (pathname.startsWith('/deals/')) {
    return { title: 'Deal Details', crumbs: [{ label: 'Deals', href: '/deals' }, { label: 'Details' }] };
  }
  if (pathname === '/brands') {
    return { title: 'Brands', crumbs: [{ label: 'Workspace', href: '/dashboard' }, { label: 'Brands' }] };
  }
  if (pathname.startsWith('/brands/')) {
    return { title: 'Brand Profile', crumbs: [{ label: 'Brands', href: '/brands' }, { label: 'Profile' }] };
  }
  if (pathname === '/invoices') {
    return { title: 'Invoices', crumbs: [{ label: 'Workspace', href: '/dashboard' }, { label: 'Invoices' }] };
  }
  if (pathname === '/invoices/new') {
    return { title: 'New Invoice', crumbs: [{ label: 'Invoices', href: '/invoices' }, { label: 'New' }] };
  }
  if (pathname.startsWith('/invoices/')) {
    return { title: 'Invoice Details', crumbs: [{ label: 'Invoices', href: '/invoices' }, { label: 'Details' }] };
  }
  if (pathname === '/settings/billing') {
    return { title: 'Billing', crumbs: [{ label: 'Settings', href: '/settings' }, { label: 'Billing' }] };
  }
  if (pathname === '/settings/get-paid') {
    return { title: 'Get Paid Page', crumbs: [{ label: 'Settings', href: '/settings' }, { label: 'Get Paid' }] };
  }
  if (pathname === '/settings/integrations/whatsapp/activity') {
    return {
      title: 'WhatsApp Activity',
      crumbs: [
        { label: 'WhatsApp', href: '/settings/integrations/whatsapp' },
        { label: 'Activity' },
      ],
    };
  }
  if (pathname === '/settings/integrations/whatsapp' || pathname === '/settings/whatsapp') {
    return { title: 'WhatsApp', crumbs: [{ label: 'Settings', href: '/settings' }, { label: 'WhatsApp' }] };
  }
  if (pathname === '/settings') {
    return { title: 'Settings', crumbs: [{ label: 'Account', href: '/dashboard' }, { label: 'Settings' }] };
  }
  if (pathname.startsWith('/studio/')) {
    const seg = pathname.split('/')[2] || '';
    const subLabel = seg.charAt(0).toUpperCase() + seg.slice(1);
    return { title: subLabel, crumbs: [{ label: 'Viral Studio', href: '/studio' }, { label: subLabel }] };
  }
  if (pathname === '/studio') {
    return { title: 'Viral Studio', crumbs: [{ label: 'Growth', href: '/dashboard' }, { label: 'Viral Studio' }] };
  }
  if (pathname === '/privacy-center') {
    return { title: 'Privacy Center', crumbs: [{ label: 'Settings', href: '/settings' }, { label: 'Privacy' }] };
  }
  if (pathname === '/help') {
    return { title: 'Help & Support', crumbs: [{ label: 'Account', href: '/dashboard' }, { label: 'Help' }] };
  }
  return { title: 'PayTrail', crumbs: [{ label: 'Dashboard', href: '/dashboard' }] };
}

const sidebarListeners = new Set<() => void>();

function subscribeSidebarStorage(onChange: () => void): () => void {
  sidebarListeners.add(onChange);
  const handleStorage = () => onChange();
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    sidebarListeners.delete(onChange);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function readSidebarCollapsed(storageKey: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(storageKey) === '1';
  } catch {
    return false;
  }
}

export function AppShell({ user, profile, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const storageKey = `paytrail_sidebar_collapsed_${user.id || 'default'}`;

  const getCollapsedSnapshot = useCallback(() => readSidebarCollapsed(storageKey), [storageKey]);
  const collapsed = useSyncExternalStore(
    subscribeSidebarStorage,
    getCollapsedSnapshot,
    () => false
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const userMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const toggleCollapsed = () => {
    const next = !readSidebarCollapsed(storageKey);
    try {
      window.localStorage.setItem(storageKey, next ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    sidebarListeners.forEach((listener) => listener());
  };

  // Close menus on route change
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setDrawerOpen(false);
    setUserMenuOpen(false);
    setNotifOpen(false);
    setSearchOpen(false);
  }

  // Global keyboard shortcuts (Cmd/Ctrl+K for quick search, Esc to close overlays)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setUserMenuOpen(false);
        setNotifOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  // Close popovers on outside click
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (userMenuOpen && userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (notifOpen && notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [notifOpen, userMenuOpen]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
    return undefined;
  }, [drawerOpen]);

  const pageMeta = useMemo(() => getPageMeta(pathname), [pathname]);

  const filteredQuickJump = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return QUICK_JUMP_ITEMS;
    return QUICK_JUMP_ITEMS.filter(
      (i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const displayName =
    profile.business_name || profile.full_name || user.email?.split('@')[0] || 'Creator';
  const initial = (profile.full_name || profile.business_name || displayName)
    .charAt(0)
    .toUpperCase();
  const userHandle = profile.handle
    ? `@${profile.handle}`
    : user.email
      ? `@${user.email.split('@')[0]}`
      : '@creator';
  const planName = (profile.plan || 'free').toLowerCase();
  const isFreePlan = planName === 'free';

  const renderSidebarContent = (isCompact: boolean, isDrawer = false) => (
    <div className="flex h-full flex-col">
      {/* Brand Row */}
      <div
        className={cn(
          'h-16 shrink-0 border-b border-border/80 flex items-center',
          isCompact ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 group min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-lg"
          onClick={isDrawer ? () => setDrawerOpen(false) : undefined}
        >
          <div className="size-9 rounded-lg bg-white border border-black/10 dark:border-white/15 flex items-center justify-center p-1 shrink-0 overflow-hidden transition-transform duration-150 group-hover:scale-105">
            <Image
              src="/images/logo-mark.webp"
              alt="PayTrail Logo"
              width={32}
              height={32}
              priority
              className="w-full h-full object-contain"
            />
          </div>
          {!isCompact && (
            <div className="flex flex-col leading-none min-w-0">
              <span className="font-display text-lg font-bold tracking-tight text-foreground truncate">
                Pay<span className="text-brand">Trail</span>
              </span>
              <span className="mt-1 text-xs font-mono text-muted-foreground tracking-wider uppercase truncate">
                Workspace
              </span>
            </div>
          )}
        </Link>

        {isDrawer && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="size-9 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav
        aria-label="Sidebar navigation"
        className={cn('flex-1 overflow-y-auto py-4 space-y-6', isCompact ? 'px-2' : 'px-3')}
      >
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            {!isCompact && (
              <div className="px-3 pb-1 text-xs font-mono font-medium uppercase tracking-wider text-muted-foreground">
                {group.label}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  title={isCompact ? item.label : undefined}
                  onClick={isDrawer ? () => setDrawerOpen(false) : undefined}
                  className={cn(
                    'group relative flex items-center rounded-lg text-sm font-medium transition-colors duration-150 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    isCompact ? 'justify-center px-0' : 'gap-3 px-3',
                    active
                      ? 'bg-brand/12 text-brand font-semibold'
                      : 'text-foreground/75 hover:text-foreground hover:bg-secondary/80'
                  )}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-brand"
                    />
                  )}
                  <Icon
                    className={cn(
                      'size-[18px] shrink-0 transition-colors duration-150',
                      active ? 'text-brand' : 'text-muted-foreground group-hover:text-foreground'
                    )}
                  />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Plan / Upgrade Card + Collapse Button */}
      <div className={cn('shrink-0 border-t border-border/80 space-y-2', isCompact ? 'p-2' : 'p-3')}>
        {isCompact ? (
          <Link
            href="/settings/billing"
            title={`${planName.toUpperCase()} Plan — Manage Billing`}
            className="flex items-center justify-center size-10 mx-auto rounded-lg border border-border bg-secondary/50 text-brand hover:border-brand/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Zap className="size-4" />
          </Link>
        ) : (
          <Link
            href="/settings/billing"
            onClick={isDrawer ? () => setDrawerOpen(false) : undefined}
            className="block rounded-xl border border-border bg-secondary/40 hover:border-brand/40 p-3.5 transition-colors duration-150 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-foreground capitalize">
                {planName} Plan
              </span>
              <ArrowUpRight className="size-3.5 text-muted-foreground group-hover:text-brand transition-colors" />
            </div>
            <p className="mt-1 text-xs text-muted-foreground leading-snug">
              {isFreePlan
                ? 'Upgrade for higher limits & Viral Studio tools.'
                : 'Manage subscription & GST receipts.'}
            </p>
          </Link>
        )}

        {!isDrawer && (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'w-full flex items-center rounded-lg h-9 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
              isCompact ? 'justify-center px-0' : 'gap-2.5 px-3'
            )}
          >
            {isCompact ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <>
                <PanelLeftClose className="size-4 shrink-0" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh w-full bg-background text-foreground flex overflow-x-clip">
      {/* Desktop Persistent Sidebar (>= 1024px) */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 sticky top-0 h-dvh border-r border-border/80 bg-card transition-[width] duration-200 ease-out z-30',
          collapsed ? 'w-[72px]' : 'w-[240px]'
        )}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer (< 1024px) */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="App navigation"
            className="relative z-50 w-[272px] max-w-[85vw] h-full bg-card border-r border-border shadow-2xl"
          >
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      {/* Main Column: Sticky Top Bar + Fluid Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 shrink-0 border-b border-border/80 bg-card/90 dark:bg-[#0B0B0B]/90 backdrop-blur-xl pt-[env(safe-area-inset-top,0px)]">
          <div className="h-14 lg:h-16 w-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            {/* Left: Drawer trigger + Breadcrumb + Page title */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="hidden md:flex lg:hidden size-11 rounded-lg border border-border bg-secondary/50 items-center justify-center text-foreground hover:bg-secondary transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <Menu className="size-5" />
              </button>

              <div className="flex flex-col min-w-0">
                <nav
                  aria-label="Breadcrumb"
                  className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground leading-none"
                >
                  {pageMeta.crumbs.map((crumb, idx) => (
                    <React.Fragment key={`${crumb.label}-${idx}`}>
                      {idx > 0 && <ChevronRight className="size-3 text-muted-foreground/60 shrink-0" />}
                      {crumb.href ? (
                        <Link
                          href={crumb.href}
                          className="hover:text-foreground transition-colors truncate"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className="truncate">{crumb.label}</span>
                      )}
                    </React.Fragment>
                  ))}
                </nav>
                <span className="font-display text-base sm:text-lg font-bold tracking-tight text-foreground leading-tight truncate">
                  {pageMeta.title}
                </span>
              </div>
            </div>

            {/* Right: Search + Notifications + Theme + User Menu */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Quick Search Trigger */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Quick search"
                className="h-9 rounded-lg border border-border bg-secondary/40 hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2 px-2.5 sm:px-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <Search className="size-4 shrink-0" />
                <span className="hidden md:inline text-xs font-medium pr-3">Search…</span>
                <kbd className="hidden xl:inline-flex items-center rounded border border-border bg-card px-1.5 py-0.5 text-xs font-mono text-muted-foreground">
                  ⌘K
                </kbd>
              </button>

              {/* Notifications Popover */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((p) => !p);
                    setUserMenuOpen(false);
                  }}
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                  className="size-9 rounded-lg border border-border bg-secondary/40 hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <Bell className="size-4" />
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-4 shadow-xl z-50 space-y-3">
                    <div className="flex items-center justify-between border-b border-border pb-2">
                      <span className="text-sm font-semibold text-foreground">Action alerts</span>
                      <span className="text-xs font-mono text-muted-foreground">Live</span>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      View overdue milestones and due-today reminders directly on your Dashboard.
                    </p>
                    <Link
                      href="/dashboard#today-actions"
                      onClick={() => setNotifOpen(false)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                    >
                      <span>Open Today&apos;s actions</span>
                      <ChevronRight className="size-3.5" />
                    </Link>
                  </div>
                )}
              </div>

              {/* Theme Toggle */}
              <ThemeToggle variant="dropdown" />

              {/* User Menu Dropdown */}
              <div ref={userMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen((p) => !p);
                    setNotifOpen(false);
                  }}
                  aria-label="Account menu"
                  aria-expanded={userMenuOpen}
                  className="flex items-center gap-2 rounded-lg border border-transparent hover:border-border hover:bg-secondary/60 px-1.5 sm:px-2 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <div className="size-8 rounded-full bg-brand/15 border border-brand/35 text-brand font-bold text-xs flex items-center justify-center font-display shrink-0">
                    {initial}
                  </div>
                  <div className="hidden md:flex flex-col text-left leading-none">
                    <span className="text-xs font-semibold text-foreground max-w-[130px] truncate">
                      {displayName}
                    </span>
                    <span className="text-xs text-muted-foreground font-mono mt-0.5 max-w-[130px] truncate">
                      {userHandle}
                    </span>
                  </div>
                  <ChevronDown className="hidden md:block size-3.5 text-muted-foreground" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-xl border border-border bg-popover p-2 shadow-xl z-50 space-y-1">
                    <div className="px-3 py-2 border-b border-border mb-1">
                      <div className="text-sm font-semibold text-foreground truncate">{displayName}</div>
                      <div className="text-xs font-mono text-muted-foreground truncate">
                        {user.email || userHandle}
                      </div>
                    </div>

                    <Link
                      href="/settings"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-secondary transition-colors"
                    >
                      <Settings className="size-4 text-muted-foreground" />
                      <span>Settings</span>
                    </Link>
                    <Link
                      href="/settings/billing"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-secondary transition-colors"
                    >
                      <CreditCard className="size-4 text-muted-foreground" />
                      <span>Billing &amp; Plan</span>
                    </Link>
                    <Link
                      href="/privacy-center"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-secondary transition-colors"
                    >
                      <ShieldCheck className="size-4 text-muted-foreground" />
                      <span>Privacy Center</span>
                    </Link>
                    <Link
                      href="/help"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-secondary transition-colors"
                    >
                      <HelpCircle className="size-4 text-muted-foreground" />
                      <span>Help &amp; Support</span>
                    </Link>

                    <div className="px-3 py-2 border-t border-border mt-1 flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Language</span>
                      <LocaleSwitcher variant="dropdown" />
                    </div>

                    <div className="pt-1 border-t border-border">
                      <form action={signOutAction}>
                        <Button
                          type="submit"
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start gap-2.5 text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-9 px-3"
                        >
                          <LogOut className="size-4" />
                          <span>Sign out</span>
                        </Button>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Fluid Main Area */}
        <main className="flex-1 min-w-0 flex flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
          {children}
        </main>
      </div>

      {/* Quick Jump Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick navigation search"
        >
          <div
            aria-hidden="true"
            onClick={() => setSearchOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <div className="relative z-50 w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
            <div className="flex items-center gap-3 px-4 border-b border-border">
              <Search className="size-4 text-muted-foreground shrink-0" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredQuickJump[0]) {
                    router.push(filteredQuickJump[0].href);
                    setSearchOpen(false);
                  }
                }}
                placeholder="Jump to a page (Deals, Invoices, WhatsApp, Settings…)"
                className="w-full h-12 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="text-xs font-mono text-muted-foreground hover:text-foreground border border-border rounded px-1.5 py-0.5 cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-1">
              {filteredQuickJump.length > 0 ? (
                filteredQuickJump.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-foreground hover:bg-secondary transition-colors"
                  >
                    <span>{item.label}</span>
                    <span className="text-xs font-mono text-muted-foreground">{item.group}</span>
                  </Link>
                ))
              ) : (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No matching pages found.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
