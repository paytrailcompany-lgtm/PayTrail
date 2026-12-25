'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Menu, X, Sparkles, LayoutDashboard } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { LocaleSwitcher } from '@/components/shared/locale-switcher';
import { InstallPayTrailButton } from '@/components/pwa/install-paytrail-button';
import { cn } from '@/lib/utils';

interface LandingNavbarProps {
  isAuthenticated?: boolean;
}

export function LandingNavbar({ isAuthenticated = false }: LandingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const navLinks = [
    { label: 'Features', href: '/#features' },
    { label: 'WhatsApp', href: '/#whatsapp' },
    { label: 'Viral Studio', href: '/#studio' },
    { label: 'Pricing', href: '/#pricing' },
    { label: 'FAQ', href: '/#faq' },
    { label: 'Free Tools', href: '/tools' },
    { label: 'Contact', href: '/contact' },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b-2 border-foreground/15 bg-card/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Highlighted Brand Logo */}
        <Link href="/" className="flex items-center gap-3.5 group">
          <div className="size-11 sm:size-12 rounded-xl bg-white border-2 border-foreground shadow-hard flex items-center justify-center p-1 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-hard-orange overflow-hidden">
            <Image
              src="/images/logo-mark.webp"
              alt="PayTrail Official Logo"
              width={44}
              height={44}
              priority
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xl sm:text-2xl font-black tracking-tight text-foreground leading-none">
                Pay<span className="text-brand">Trail</span>
              </span>
              <span className="size-2 rounded-full bg-brand animate-pulse" />
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-[10px] font-mono font-bold tracking-widest uppercase px-1.5 py-0.5 rounded bg-brand-tint text-brand-dark border border-brand/30">
                Creator Finance
              </span>
            </div>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden lg:flex items-center gap-4 xl:gap-6">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-foreground/80 hover:text-brand-dark hover:underline underline-offset-4 decoration-2 decoration-brand transition-colors whitespace-nowrap"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Auth & Install CTAs */}
        <div className="hidden lg:flex items-center gap-2 xl:gap-3">
          <LocaleSwitcher variant="dropdown" />
          <ThemeToggle variant="dropdown" />
          <InstallPayTrailButton
            source="navbar_desktop"
            label="Install PayTrail"
            compactLabel="Install"
            variant="neo"
            size="sm"
            className="h-9 px-3 border-foreground/20 hover:border-brand/50"
          />
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'default' }),
                'gap-2 font-bold'
              )}
            >
              <LayoutDashboard className="size-4" />
              Go to Dashboard
              <ArrowRight className="size-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-semibold text-foreground/80 hover:text-foreground px-3 py-2 transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className={cn(
                  buttonVariants({ variant: 'brand', size: 'default' }),
                  'gap-1.5 font-bold'
                )}
              >
                Get started free
                <ArrowRight className="size-4" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile & Tablet Controls (< lg screens) */}
        <div className="flex lg:hidden items-center gap-1.5 sm:gap-2.5">
          <LocaleSwitcher variant="dropdown" className="hidden sm:inline-block" />
          <ThemeToggle variant="dropdown" />
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'sm' }),
                'text-xs font-bold'
              )}
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/signup"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'sm' }),
                'text-xs font-bold whitespace-nowrap px-2.5 sm:px-3'
              )}
            >
              <span className="hidden sm:inline">Get started free</span>
              <span className="inline sm:hidden">Start Free</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="size-11 sm:size-10 rounded-xl border-2 border-foreground bg-card shadow-hard flex items-center justify-center text-foreground hover:bg-muted transition-colors touch-manipulation min-h-[44px] min-w-[44px]"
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
          className="lg:hidden border-t-2 border-foreground/15 bg-card px-4 pt-4 pb-6 space-y-4 shadow-hard animate-in fade-in slide-in-from-top-2 duration-150"
        >
          <nav className="flex flex-col space-y-1.5">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3.5 py-2.5 rounded-lg text-base sm:text-sm font-semibold text-foreground hover:bg-secondary hover:text-brand-dark transition-colors min-h-[44px] flex items-center touch-manipulation"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Theme & Language selector in mobile drawer */}
          <div className="pt-2 pb-1 border-t border-border flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Language</span>
            <LocaleSwitcher variant="dropdown" />
          </div>
          <div className="pt-2 pb-1 border-t border-border flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Theme</span>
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

