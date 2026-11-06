'use client';

import { useState } from 'react';
import { Copy, Check, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { StudioHook } from '@/lib/studio-content/hooks';

interface TodaysHookCardProps {
  hook: StudioHook;
}

export function TodaysHookCard({ hook }: TodaysHookCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(hook.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="rounded-2xl border-2 border-foreground bg-card p-4 sm:p-6 shadow-hard flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="space-y-2 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-brand-tint text-brand-dark border border-brand/30">
            {hook.niche}
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-secondary text-foreground/80">
            {hook.style.replace('_', ' ')}
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-secondary text-foreground/80">
            {hook.platform}
          </span>
          {hook.isTemplate && (
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-foreground text-background">
              Fill-in Template
            </span>
          )}
        </div>

        <p className="text-base sm:text-lg font-bold text-foreground leading-snug">
          &ldquo;{hook.text}&rdquo;
        </p>

        <p className="text-xs text-muted-foreground flex items-center gap-1.5 font-mono">
          <Sparkles className="size-3 text-brand" />
          Tip: Fill in bracketed placeholders with specific numbers or tools relevant to your audience.
        </p>
      </div>

      <Button
        onClick={handleCopy}
        variant="outline"
        size="sm"
        className="w-full sm:w-auto shrink-0 border-2 border-foreground font-mono text-xs font-bold gap-1.5 hover:bg-brand hover:text-brand-foreground hover:border-foreground transition-colors shadow-xs min-h-[44px] sm:min-h-9 touch-manipulation"
      >
        {copied ? (
          <>
            <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            Copied!
          </>
        ) : (
          <>
            <Copy className="size-3.5" />
            Copy Hook
          </>
        )}
      </Button>
    </div>
  );
}

