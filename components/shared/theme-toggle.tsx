'use client';

import * as React from 'react';
import { useState, useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import { Sun, Moon, Monitor, Check } from 'lucide-react';
import { updateThemePreferenceAction } from '@/app/(dashboard)/settings/actions';
import { cn } from '@/lib/utils';

export type ThemeToggleVariant = 'dropdown' | 'segmented' | 'compact';

interface ThemeToggleProps {
  variant?: ThemeToggleVariant;
  className?: string;
  showLabels?: boolean;
}

const THEME_OPTIONS = [
  { value: 'system', label: 'Default', description: 'Follows your device system setting', icon: Monitor },
  { value: 'light', label: 'Light', description: 'Warm editorial off-white and crisp black', icon: Sun },
  { value: 'dark', label: 'Dark', description: 'Deep obsidian and vibrant orange accents', icon: Moon },
] as const;

export function ThemeToggle({
  variant = 'dropdown',
  className,
  showLabels = false,
}: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Prevent hydration mismatch: render placeholder until mounted
  useEffect(() => {
    setMounted(true);
  }, []);

  // Close dropdown on outside click or escape
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelectTheme = (newTheme: 'system' | 'light' | 'dark') => {
    setTheme(newTheme);
    setIsOpen(false);

    // Persist to profiles table if logged in
    updateThemePreferenceAction(newTheme).catch(() => {
      // Ignored for unauthenticated visitors; localStorage handles client persistence
    });
  };

  if (!mounted) {
    if (variant === 'segmented') {
      return (
        <div
          className={cn(
            'inline-flex h-10 w-full sm:w-auto items-center rounded-xl border border-border bg-muted/60 p-1 opacity-50',
            className
          )}
          aria-hidden="true"
        >
          <div className="h-8 w-24 rounded-lg bg-card" />
        </div>
      );
    }
    return (
      <div
        className={cn('size-11 sm:size-9 rounded-xl border border-border bg-card/60 opacity-50', className)}
        aria-hidden="true"
      />
    );
  }

  const currentTheme = theme || 'system';

  // 1. SEGMENTED CONTROL (for Settings & Appearance cards)
  if (variant === 'segmented') {
    return (
      <div
        role="radiogroup"
        aria-label="Select color theme"
        className={cn(
          'inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-secondary/80 border border-border',
          className
        )}
      >
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isSelected = currentTheme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => handleSelectTheme(opt.value)}
              className={cn(
                'inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all duration-150',
                isSelected
                  ? 'bg-card text-foreground shadow-xs border border-border/80'
                  : 'text-muted-foreground hover:text-foreground hover:bg-card/50'
              )}
            >
              <Icon className={cn('size-4', isSelected ? 'text-brand' : 'text-muted-foreground')} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // 2. COMPACT SEGMENTED PILL (3 icons side-by-side)
  if (variant === 'compact') {
    return (
      <div
        role="radiogroup"
        aria-label="Color theme"
        className={cn(
          'inline-flex items-center p-0.5 rounded-lg bg-secondary/80 border border-border',
          className
        )}
      >
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isSelected = currentTheme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`Switch to ${opt.label} theme`}
              title={`${opt.label}: ${opt.description}`}
              onClick={() => handleSelectTheme(opt.value)}
              className={cn(
                'size-7 rounded-md flex items-center justify-center transition-all duration-150',
                isSelected
                  ? 'bg-card text-brand shadow-xs border border-border/60'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="size-3.5" />
            </button>
          );
        })}
      </div>
    );
  }

  // 3. DROPDOWN (standard navbar button)
  const ActiveIcon =
    currentTheme === 'dark' ? Moon : currentTheme === 'light' ? Sun : Monitor;

  return (
    <div className={cn('relative inline-block text-left', className)} ref={dropdownRef}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label={`Current theme: ${currentTheme}. Click to change theme.`}
        onClick={() => setIsOpen((prev) => !prev)}
        className="size-11 sm:size-9 rounded-xl border border-border bg-card hover:bg-secondary/80 text-foreground flex items-center justify-center transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring touch-manipulation"
      >
        <ActiveIcon className="size-4 text-foreground transition-transform duration-150" />
        {showLabels && (
          <span className="ml-2 text-xs font-semibold capitalize hidden sm:inline">
            {currentTheme === 'system' ? 'Default' : currentTheme}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute right-0 mt-2 w-48 rounded-xl border-2 border-foreground bg-card p-1.5 shadow-hard z-50 animate-in fade-in-0 zoom-in-95 duration-100"
        >
          <div className="px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground border-b border-border mb-1">
            Theme Mode
          </div>
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = currentTheme === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => handleSelectTheme(opt.value)}
                className={cn(
                  'w-full min-h-[40px] sm:min-h-0 flex items-center justify-between px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-lg text-sm sm:text-xs font-medium transition-colors text-left touch-manipulation',
                  isSelected
                    ? 'bg-brand/15 text-brand-dark font-bold'
                    : 'text-foreground hover:bg-secondary'
                )}
              >
                <div className="flex items-center gap-2">
                  <Icon className={cn('size-3.5', isSelected ? 'text-brand' : 'text-muted-foreground')} />
                  <span>{opt.label}</span>
                </div>
                {isSelected && <Check className="size-3.5 text-brand" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
