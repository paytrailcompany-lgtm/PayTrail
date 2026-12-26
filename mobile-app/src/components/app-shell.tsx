import * as React from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Handshake,
  Building2,
  Receipt,
  Settings,
  Sun,
  Moon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMobileTheme } from '@mobile/lib/theme';
import { BrandLogo } from './brand-logo';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/deals', label: 'Deals', icon: Handshake },
  { to: '/brands', label: 'Brands', icon: Building2 },
  { to: '/invoices', label: 'Invoices', icon: Receipt },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const;

export function AppShell() {
  const { resolvedTheme, toggleTheme } = useMobileTheme();
  const location = useLocation();

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      {/* Top Native App Bar */}
      <header className="sticky top-0 z-30 pt-safe border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="h-14 px-4 flex items-center justify-between gap-3">
          <BrandLogo size="sm" />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="pt-press size-10 rounded-xl border border-border/80 bg-card flex items-center justify-center text-foreground touch-manipulation"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="size-4 pt-scale-in" key="sun" />
            ) : (
              <Moon className="size-4 pt-scale-in" key="moon" />
            )}
          </button>
        </div>
      </header>

      {/* Main Scrollable Content Viewport with Smooth Route Transition */}
      <main
        key={location.pathname}
        className="pt-page-enter flex-1 w-full max-w-2xl mx-auto px-4 py-5 pb-28"
      >
        <Outlet />
      </main>

      {/* Android 5-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-30 pb-safe border-t border-border/80 bg-card/95 backdrop-blur-md"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'pt-press flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium transition-colors touch-manipulation',
                    isActive
                      ? 'text-brand-dark dark:text-brand font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={cn(
                        'px-3.5 py-1 rounded-full transition-all duration-200',
                        isActive ? 'bg-brand/15 pt-nav-pop' : 'bg-transparent'
                      )}
                    >
                      <Icon className="size-5" strokeWidth={isActive ? 2.4 : 1.8} />
                    </div>
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
