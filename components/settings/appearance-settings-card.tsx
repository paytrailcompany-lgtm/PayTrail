'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { useTheme } from 'next-themes';
import { useIsMounted } from '@/lib/hooks/use-is-mounted';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { HoverInfo } from '@/components/ui/hover-info';
import { updateThemePreferenceAction } from '@/app/(dashboard)/settings/actions';
import { Monitor, Sun, Moon, Check, Sparkles, Languages } from 'lucide-react';
import { LocaleSwitcher } from '@/components/shared/locale-switcher';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/toast';

const APPEARANCE_OPTIONS = [
  {
    value: 'system',
    label: 'Default',
    tagline: 'System sync',
    description:
      'Automatically follows your macOS, Windows, iOS, or Android appearance schedule. Invoices and tax PDFs always render on crisp white A4 paper.',
    icon: Monitor,
    previewBg: 'bg-gradient-to-r from-[#FAF7F2] to-[#0A0A0A]',
  },
  {
    value: 'light',
    label: 'Light',
    tagline: 'Warm light',
    description:
      'Warm off-white editorial surfaces with high-contrast typography and accessible PayTrail orange accents.',
    icon: Sun,
    previewBg: 'bg-[#FAF7F2]',
  },
  {
    value: 'dark',
    label: 'Dark',
    tagline: 'Obsidian dark',
    description:
      'Low-glare near-black surfaces tuned for comfortable night sessions with subtle elevated cards.',
    icon: Moon,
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
    if (initialTheme && initialTheme !== theme) {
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
          description: `Theme mode set to ${mode === 'system' ? 'Default (System sync)' : mode}.`,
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
    <Card variant="neo" className="overflow-visible">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-full bg-brand/10 flex items-center justify-center text-brand-dark dark:text-brand">
              <Sparkles className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <CardTitle className="text-base font-semibold text-foreground">
                  Appearance &amp; Theme
                </CardTitle>
                <HoverInfo
                  title="Theme & PDF behavior"
                  content="Default mode follows your device schedule automatically. Generated invoices and tax PDFs always render on pure white A4 paper regardless of your chosen theme."
                />
              </div>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Choose your workspace appearance. Hover any option for details.
              </CardDescription>
            </div>
          </div>
          {isSaving && (
            <span className="text-xs text-muted-foreground animate-pulse">
              Saving...
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Theme mode">
          {APPEARANCE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = currentTheme === opt.value;

            return (
              <HoverInfo
                key={opt.value}
                title={`${opt.label} (${opt.tagline})`}
                content={opt.description}
                align="center"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => handleSelect(opt.value)}
                  className={cn(
                    'w-full group relative flex items-center justify-between gap-3 text-left p-3.5 rounded-2xl border transition-all duration-150 cursor-pointer',
                    isSelected
                      ? 'border-brand bg-brand/[0.04] dark:bg-brand/[0.08] shadow-xs'
                      : 'border-border/80 bg-card hover:border-foreground/25 hover:bg-secondary/40'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        'size-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors',
                        isSelected
                          ? 'border-brand/40 bg-brand/15 text-brand-dark dark:text-brand'
                          : 'border-border/70 bg-secondary/70 text-muted-foreground group-hover:text-foreground'
                      )}
                    >
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground leading-tight">
                        {opt.label}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5 truncate">
                        {opt.tagline}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn('size-3.5 rounded-full border border-border/80', opt.previewBg)}
                      aria-hidden="true"
                    />
                    {isSelected && (
                      <div className="size-5 rounded-full bg-brand text-[#0A0A0A] flex items-center justify-center">
                        <Check className="size-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                </button>
              </HoverInfo>
            );
          })}
        </div>

        {/* Language & Multilingual Locale */}
        <div className="pt-5 border-t border-border/70">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <Languages className="size-4 text-brand" />
                <h3 className="text-sm font-semibold text-foreground">
                  Language &amp; Locale
                </h3>
                <HoverInfo
                  title="Interface language"
                  content="Switch your PayTrail interface between English, हिन्दी (Devanagari), and Hinglish."
                />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                English, हिन्दी, or Hinglish
              </p>
            </div>
            <LocaleSwitcher variant="pills" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
