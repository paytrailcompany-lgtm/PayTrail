import Link from 'next/link';
import { signOutAction } from '@/app/(auth)/actions';
import { Button } from '@/components/ui/button';
import { LogOut, Settings } from 'lucide-react';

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
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left: Brand Logo & Nav */}
        <div className="flex items-center gap-8">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-zinc-900 dark:bg-white flex items-center justify-center text-white dark:text-zinc-900 font-bold text-base shadow-xs">
              P
            </div>
            <div className="flex flex-col">
              <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 leading-none">
                PayTrail
              </span>
              <span className="text-[10px] text-zinc-400 font-medium tracking-wider uppercase mt-0.5">
                Creator Finance
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              href="/dashboard"
              className="px-3 py-1.5 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Dashboard
            </Link>
            <Link
              href="/brands"
              className="px-3 py-1.5 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Brands & Contacts
            </Link>
            <Link
              href="/deals"
              className="px-3 py-1.5 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Deals
            </Link>
            <Link
              href="/invoices"
              className="px-3 py-1.5 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Invoices
            </Link>
            <Link
              href="/settings"
              className="px-3 py-1.5 rounded-md text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Settings
            </Link>
          </nav>
        </div>

        {/* Right: Creator Profile & Sign out */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 pl-3 border-l border-zinc-200 dark:border-zinc-800">
            <div className="size-8 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              {initial}
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 leading-tight">
                {profile?.business_name || displayName}
              </span>
              {profile?.handle && (
                <span className="text-[10px] text-zinc-400 font-mono leading-none mt-0.5">
                  @{profile.handle}
                </span>
              )}
            </div>
          </div>

          <Link
            href="/settings"
            className="size-8 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            title="Settings & Tax Profile"
          >
            <Settings className="size-4" />
          </Link>

          <form action={signOutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              title="Sign out"
            >
              <LogOut className="size-3.5 mr-1.5" />
              <span className="text-xs">Sign out</span>
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}

