'use client';

import * as React from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface HoverInfoProps {
  /** Optional bold title shown at top of popover */
  title?: string;
  /** Detailed explanation revealed when dwelling with cursor or focusing */
  content: React.ReactNode;
  /** Optional custom trigger; defaults to a subtle (i) icon button */
  children?: React.ReactNode;
  /** Preferred horizontal alignment of the popover */
  align?: 'left' | 'center' | 'right';
  /** Dwell delay in ms before opening on hover (default 220ms) */
  delayMs?: number;
  className?: string;
  ariaLabel?: string;
}

/**
 * Progressive-disclosure hover/focus info popover.
 * Keeps UI surfaces clean by revealing secondary explanations only when the user
 * pauses their cursor over an option or focuses/taps the info trigger.
 */
export function HoverInfo({
  title,
  content,
  children,
  align = 'center',
  delayMs = 220,
  className,
  ariaLabel = 'More information',
}: HoverInfoProps) {
  const [open, setOpen] = React.useState(false);
  const openTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = React.useId();

  const clearTimers = () => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  };

  const handleMouseEnter = () => {
    clearTimers();
    openTimerRef.current = setTimeout(() => setOpen(true), delayMs);
  };

  const handleMouseLeave = () => {
    clearTimers();
    closeTimerRef.current = setTimeout(() => setOpen(false), 120);
  };

  React.useEffect(() => clearTimers, []);

  const alignClasses =
    align === 'left'
      ? 'left-0'
      : align === 'right'
      ? 'right-0'
      : 'left-1/2 -translate-x-1/2';

  return (
    <span
      className={cn('relative inline-flex items-center', className)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
    >
      {children ? (
        <span
          tabIndex={0}
          aria-describedby={open ? id : undefined}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="inline-flex w-full focus:outline-none"
        >
          {children}
        </span>
      ) : (
        <button
          type="button"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-describedby={open ? id : undefined}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen((prev) => !prev);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="inline-flex items-center justify-center size-5 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Info className="size-3.5" aria-hidden="true" />
        </button>
      )}

      {open && (
        <div
          id={id}
          role="tooltip"
          className={cn(
            'absolute bottom-full mb-2 z-50 w-64 sm:w-72 rounded-2xl border border-border/90 bg-card/95 dark:bg-[#18181A]/95 backdrop-blur-xl p-3.5 shadow-[0_14px_34px_-10px_rgba(10,10,10,0.18)] dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.7)] text-left pointer-events-auto animate-in fade-in zoom-in-95 duration-150',
            alignClasses
          )}
        >
          {title && (
            <div className="text-xs font-semibold text-foreground mb-1">{title}</div>
          )}
          <div className="text-xs text-muted-foreground leading-relaxed">{content}</div>
        </div>
      )}
    </span>
  );
}
