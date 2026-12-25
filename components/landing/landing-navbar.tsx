'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Menu, X, LayoutDashboard } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { LocaleSwitcher } from '@/components/shared/locale-switcher';
import { InstallPayTrailButton } from '@/components/pwa/install-paytrail-button';
import { cn } from '@/lib/utils';

interface LandingNavbarProps {
  isAuthenticated?: boolean;
}

const CENTER_NAV_LINKS = [
  { label: 'Features', href: '/#features' },
  { label: 'WhatsApp', href: '/#whatsapp' },
  { label: 'Viral Studio', href: '/#studio' },
  { label: 'Pricing', href: '/#pricing' },
  { label: 'FAQ', href: '/#faq' },
] as const;

const MOBILE_EXTRA_LINKS = [
  { label: 'Free Tools', href: '/tools' },
  { label: 'Contact', href: '/contact' },
] as const;

export function LandingNavbar({ isAuthenticated = false }: LandingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full backdrop-blur-md transition-colors duration-200',
        scrolled
          ? 'bg-card/90 border-b border-foreground/15 shadow-xs'
          : 'bg-background/80 border-b border-transparent'
      )}
    >
      <div className="landing-container h-16 lg:h-20 flex items-center justify-between gap-4 lg:gap-6">
        {/* Left: Brand Logo + compact Creator Finance label */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="size-10 sm:size-11 rounded-xl bg-white border-2 border-foreground shadow-hard flex items-center justify-center p-1 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-hard-orange overflow-hidden shrink-0">
            <Image
              src="/images/logo-mark.webp"
              alt="PayTrail Official Logo"
              width={40}
              height={40}
              priority
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display text-xl sm:text-2xl font-black tracking-tight text-foreground whitespace-nowrap">
              Pay<span className="text-brand">Trail</span>
            </span>
            <span className="mt-1 text-[10px] font-mono font-semibold tracking-widest uppercase text-muted-foreground whitespace-nowrap">
              Creator Finance
            </span>
          </div>
        </Link>

        {/* Center: Primary 5 Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center justify-center gap-7 xl:gap-9 min-w-0"
        >
          {CENTER_NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-foreground/85 hover:text-brand transition-colors whitespace-nowrap shrink-0"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right: Controls + Log in + Single Primary CTA */}
        <div className="hidden lg:flex items-center gap-6 shrink-0">
          <div className="flex items-center gap-2.5">
            <LocaleSwitcher variant="dropdown" />
            <ThemeToggle variant="dropdown" />
          </div>

          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'default' }),
                'gap-2 font-bold whitespace-nowrap shrink-0'
              )}
            >
              <LayoutDashboard className="size-4" />
              Go to Dashboard
              <ArrowRight className="size-4" />
            </Link>
          ) : (
            <div className="flex items-center gap-6 shrink-0">
              <Link
                href="/login"
                className="text-sm font-semibold text-foreground/85 hover:text-foreground transition-colors whitespace-nowrap shrink-0"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'default' }),
                  'gap-1.5 font-bold whitespace-nowrap shrink-0 px-5'
                )}
              >
                Get started free
                <ArrowRight className="size-4" />
              </Link>
            </div>
          )}
        </div>

        {/* Mobile & Tablet Controls (< lg screens) */}
        <div className="flex lg:hidden items-center gap-2 sm:gap-3 shrink-0">
          <LocaleSwitcher variant="dropdown" className="hidden sm:inline-block" />
          <ThemeToggle variant="dropdown" className="hidden sm:inline-flex" />
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'sm' }),
                'text-xs font-bold whitespace-nowrap'
              )}
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/signup"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'sm' }),
                'text-xs font-bold whitespace-nowrap px-3'
              )}
            >
              <span className="hidden sm:inline">Get started free</span>
              <span className="inline sm:hidden">Start Free</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="size-11 rounded-xl border-2 border-foreground bg-card shadow-hard flex items-center justify-center text-foreground hover:bg-muted transition-colors touch-manipulation min-h-[44px] min-w-[44px]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer Menu */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="lg:hidden border-t border-foreground/15 bg-card px-5 pt-4 pb-6 space-y-4 shadow-hard animate-in fade-in slide-in-from-top-2 duration-150"
        >
          <nav className="flex flex-col space-y-1">
            {[...CENTER_NAV_LINKS, ...MOBILE_EXTRA_LINKS].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3.5 py-2.5 rounded-lg text-base font-semibold text-foreground hover:bg-secondary hover:text-brand transition-colors min-h-[44px] flex items-center touch-manipulation"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="pt-2 pb-1 border-t border-border flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Language</span>
            <LocaleSwitcher variant="dropdown" />
          </div>
          <div className="pt-2 pb-1 border-t border-border flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Theme</span>
            <ThemeToggle variant="compact" />
          </div>

          <div className="pt-3 border-t border-border flex flex-col gap-2.5">
            <InstallPayTrailButton
              source="navbar_mobile"
              label="Install PayTrail"
              variant="neo"
              size="default"
              onAction={() => setMobileMenuOpen(false)}
              className="w-full justify-center font-semibold border-foreground/20"
            />
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'lg' }),
                  'w-full justify-center font-bold gap-2'
                )}
              >
                <LayoutDashboard className="size-5" />
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    buttonVariants({ variant: 'neo', size: 'default' }),
                    'w-full justify-center font-semibold'
                  )}
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    buttonVariants({ variant: 'brand', size: 'lg' }),
                    'w-full justify-center font-bold gap-2'
                  )}
                >
                  Get started free
                  <ArrowRight className="size-5" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
