'use client';

import { useState } from 'react';
import { Copy, Check, Bookmark, BookmarkCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { saveStudioItemAction } from '@/app/(dashboard)/studio/actions';
import type { StudioHook } from '@/lib/studio-content/hooks';

interface HookCardProps {
  hook: StudioHook;
  isSaved?: boolean;
}

export function HookCard({ hook, isSaved = false }: HookCardProps) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(isSaved);
  const [isSaving, setIsSaving] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(hook.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleSave = async () => {
    if (saved || isSaving) return;
    setIsSaving(true);
    try {
      const res = await saveStudioItemAction({
        type: 'hook',
        title: hook.text.slice(0, 50),
        content: hook as unknown as Record<string, unknown>,
      });
      if (res.success) {
        setSaved(true);
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Render template brackets like [Topic] with high-contrast styling
  const renderFormattedText = (text: string) => {
    const parts = text.split(/(\[[^\]]+\])/g);
    return parts.map((part, index) => {
      if (part.startsWith('[') && part.endsWith(']')) {
        return (
          <span
            key={index}
            className="px-1.5 py-0.5 rounded bg-brand-tint border border-brand/40 text-brand-dark font-mono text-xs font-bold mx-0.5"
          >
            {part}
          </span>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };

  return (
    <div className="rounded-xl border-2 border-foreground bg-card p-4 sm:p-5 shadow-hard flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition-transform group">
      <div className="space-y-3">
        {/* Badges */}
        <div className="flex flex-wrap items-center gap-1.5">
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
              Template
            </span>
          )}
        </div>

        {/* Text */}
        <p className="text-sm font-semibold text-foreground leading-relaxed">
          &ldquo;{renderFormattedText(hook.text)}&rdquo;
        </p>
      </div>

      {/* Action Controls */}
      <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono text-muted-foreground uppercase">
          Goal: {hook.goal}
        </span>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleSave}
            disabled={saved || isSaving}
            className="min-h-[38px] sm:min-h-8 h-8 px-2.5 sm:px-2 text-xs font-mono text-muted-foreground hover:text-foreground touch-manipulation"
            title={saved ? 'Saved to Library' : 'Save to Library'}
          >
            {saved ? (
              <BookmarkCheck className="size-4 sm:size-3.5 text-brand" />
            ) : (
              <Bookmark className="size-4 sm:size-3.5" />
            )}
            <span className="sr-only">Save</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="min-h-[38px] sm:min-h-8 h-8 px-3 sm:px-2.5 text-xs font-mono font-bold border border-foreground gap-1 hover:bg-brand hover:text-brand-foreground hover:border-foreground transition-colors touch-manipulation"
          >
            {copied ? (
              <>
                <Check className="size-3.5 sm:size-3 text-emerald-600 dark:text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="size-3.5 sm:size-3" />
                Copy
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

