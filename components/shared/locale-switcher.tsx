'use client';

import * as React from 'react';
import { useState, useRef, useEffect } from 'react';
import { useLocale } from '@/components/providers/locale-provider';
import { SUPPORTED_LOCALES, Locale } from '@/lib/i18n';
import { Languages, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LocaleSwitcherProps {
  variant?: 'dropdown' | 'pills';
  className?: string;
}

export function LocaleSwitcher({ variant = 'dropdown', className }: LocaleSwitcherProps) {
  const { locale, setLocale } = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const currentLocale = SUPPORTED_LOCALES.find((l) => l.code === locale) || SUPPORTED_LOCALES[0];

  if (variant === 'pills') {
    return (
      <div className={cn('inline-flex items-center gap-1.5 p-1 rounded-xl bg-secondary/60 border border-border', className)}>
        {SUPPORTED_LOCALES.map((item) => {
          const isActive = item.code === locale;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => setLocale(item.code)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center gap-1.5',
                isActive
                  ? 'bg-card text-foreground border border-brand/40 shadow-xs text-brand font-bold'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
              )}
            >
              <span>{item.nativeName}</span>
              <span className="text-[10px] font-mono text-muted-foreground uppercase opacity-75">
                ({item.badge})
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={cn('relative inline-block text-left', className)}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'h-11 sm:h-8 px-3 sm:px-2.5 rounded-lg border border-border/60 dark:border-white/[0.08] bg-secondary/30 dark:bg-white/[0.02] hover:bg-secondary dark:hover:bg-white/[0.08] text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors select-none text-xs font-medium touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40'
        )}
        title="Change Language / भाषा बदलें"
        aria-label="Change Language"
        aria-expanded={isOpen}
      >
        <Languages className="size-3.5 text-muted-foreground" />
        <span className="font-mono text-[11px] font-bold tracking-wider uppercase text-foreground">
          {currentLocale.badge}
        </span>
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-44 rounded-xl border border-border/80 dark:border-white/[0.1] bg-card dark:bg-[#141414] shadow-hard-dark py-1 z-50 animate-in fade-in zoom-in-95 duration-100 focus:outline-none"
        >
          <div className="px-3 py-1.5 text-[10px] font-mono font-bold tracking-widest text-muted-foreground uppercase border-b border-border/60 dark:border-white/[0.06]">
            Select Language
          </div>
          {SUPPORTED_LOCALES.map((item) => {
            const isSelected = item.code === locale;
            return (
              <button
                key={item.code}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLocale(item.code);
                  setIsOpen(false);
                }}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-left transition-colors',
                  isSelected
                    ? 'text-brand bg-brand/10 dark:bg-brand/15 font-semibold'
                    : 'text-foreground hover:bg-secondary dark:hover:bg-white/[0.04]'
                )}
              >
                <div className="flex flex-col">
                  <span className="font-medium">{item.nativeName}</span>
                  <span className="text-[10px] text-muted-foreground">{item.label}</span>
                </div>
                {isSelected && <Check className="size-3.5 text-brand shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
