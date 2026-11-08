'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { useTheme } from 'next-themes';
import { useIsMounted } from '@/lib/hooks/use-is-mounted';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { updateThemePreferenceAction } from '@/app/(dashboard)/settings/actions';
import { Monitor, Sun, Moon, Check, Sparkles, Languages } from 'lucide-react';
import { LocaleSwitcher } from '@/components/shared/locale-switcher';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/toast';

const APPEARANCE_OPTIONS = [
  {
    value: 'system',
    label: 'Default',
    tagline: 'System Sync',
    description: 'Automatically switches between light and dark to follow your device or OS setting.',
    icon: Monitor,
    badge: 'Recommended',
    previewBg: 'bg-gradient-to-r from-[#FAF7F2] to-[#0A0A0A]',
  },
  {
    value: 'light',
    label: 'Light',
    tagline: 'Warm Editorial',
    description: 'Warm off-white #FAF7F2 backgrounds, crisp black typography, and accessible orange accents.',
    icon: Sun,
    badge: 'Classic',
    previewBg: 'bg-[#FAF7F2]',
  },
  {
    value: 'dark',
    label: 'Dark',
    tagline: 'Deep Obsidian',
    description: 'Near-black #0A0A0A layers with luminous brand orange #FF5A1F neon drop-shadows.',
    icon: Moon,
    badge: 'Focused',
    previewBg: 'bg-[#0A0A0A]',
  },
] as const;

interface AppearanceSettingsCardProps {
  initialTheme?: 'system' | 'light' | 'dark';
}

export function AppearanceSettingsCard({ initialTheme }: AppearanceSettingsCardProps) {
  const { theme, setTheme } = useTheme();
  const mounted = useIsMounted();
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    // If the server has a saved preference and client has default/none, synchronize
    if (initialTheme && initialTheme !== theme) {
      // If user hasn't explicitly set localStorage on this browser yet, respect server profile
      const local = localStorage.getItem('theme');
      if (!local) {
        setTheme(initialTheme);
      }
    }
  }, [initialTheme, setTheme, theme]);

  const currentTheme = mounted ? (theme || 'system') : (initialTheme || 'system');

  const handleSelect = async (mode: 'system' | 'light' | 'dark') => {
    if (mode === theme) return;
    setTheme(mode);
    setIsSaving(true);

    try {
      const res = await updateThemePreferenceAction(mode);
      if (res?.error) {
        toast({
          title: 'Theme preference saved locally',
          description: res.error,
          variant: 'default',
        });
      } else {
        toast({
          title: 'Appearance updated',
          description: `Theme mode set to ${mode === 'system' ? 'Default (Device Sync)' : mode}.`,
          variant: 'success',
        });
      }
    } catch {
      toast({
        title: 'Theme preference saved',
        description: 'Applied on this device.',
        variant: 'default',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card variant="neo" className="overflow-hidden">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-brand-tint border border-brand/30 flex items-center justify-center text-brand-dark">
              <Sparkles className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Appearance & Theme
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Customize your PayTrail interface for comfortable day and night creator workflows.
              </CardDescription>
            </div>
          </div>
          {isSaving && (
            <span className="text-[11px] font-mono text-muted-foreground animate-pulse">
              Saving...
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {APPEARANCE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = currentTheme === opt.value;

            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelect(opt.value)}
                className={cn(
                  'group relative flex flex-col justify-between text-left p-4 rounded-xl border-2 transition-all duration-150',
                  isSelected
                    ? 'border-brand bg-card shadow-hard-orange -translate-y-0.5'
                    : 'border-border bg-card/60 hover:border-foreground/40 hover:bg-card'
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className={cn(
                        'size-9 rounded-lg border flex items-center justify-center transition-colors',
                        isSelected
                          ? 'border-brand bg-brand-tint text-brand-dark'
                          : 'border-border bg-secondary text-muted-foreground group-hover:text-foreground'
                      )}
                    >
                      <Icon className="size-4" />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border',
                          isSelected
                            ? 'border-brand/40 bg-brand/10 text-brand-dark'
                            : 'border-border text-muted-foreground'
                        )}
                      >
                        {opt.badge}
                      </span>
                      {isSelected && (
                        <div className="size-5 rounded-full bg-brand text-brand-foreground flex items-center justify-center">
                          <Check className="size-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-foreground">
                        {opt.label}
                      </h4>
                      <span className="text-[11px] text-muted-foreground font-mono">
                        ({opt.tagline})
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                      {opt.description}
                    </p>
                  </div>
                </div>

                {/* Micro Preview Bar */}
                <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                  <span>Palette</span>
                  <div className={cn('h-2.5 w-16 rounded-full border border-border/80', opt.previewBg)} />
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-muted-foreground font-mono pt-1">
          <strong>Tip:</strong> Default mode automatically adopts macOS / Windows / iOS / Android dark mode schedules. Invoices and tax PDFs always render on pure white A4 paper regardless of chosen mode.
        </p>

        {/* Language & Multilingual Locale */}
        <div className="pt-6 border-t border-border space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Languages className="size-4 text-brand" />
                Language &amp; Locale (भाषा)
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Switch your interface language between English, हिन्दी (Devanagari), and Hinglish.
              </p>
            </div>
            <LocaleSwitcher variant="pills" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
