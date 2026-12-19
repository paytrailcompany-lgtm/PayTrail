'use client';

import * as React from 'react';
import { useState } from 'react';
import { Mail, Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { siteConfig } from '@/lib/site-config';

interface SupportEmailLinkProps {
  className?: string;
  variant?: 'inline' | 'pill' | 'button' | 'minimal';
  showIcon?: boolean;
  label?: string;
  allowCopy?: boolean;
}

/**
 * Visible Support Email Component
 *
 * Always renders the configured support email visibly during SSR and on the client
 * so users and non-JS browsers always see the real support address.
 *
 * If no support email is configured, renders null (completely hidden).
 */
export function SupportEmailLink({
  className,
  variant = 'inline',
  showIcon = true,
  label,
  allowCopy = false,
}: SupportEmailLinkProps) {
  const [copied, setCopied] = useState(false);

  const email = siteConfig.supportEmail;
  if (!email) return null;

  const [user, domain] = email.split('@');
  if (!user || !domain) return null;

  const handleCopy = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const displayText = label || email;
  const mailtoHref = `mailto:${email}?subject=${encodeURIComponent('PayTrail Support Inquiry')}`;

  if (variant === 'pill') {
    return (
      <div className={cn('inline-flex items-center gap-1.5', className)}>
        <a
          href={mailtoHref}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-card text-xs font-medium text-foreground hover:border-brand hover:text-brand transition-colors shadow-xs touch-manipulation"
          aria-label={`Send email to ${user} at ${domain}`}
        >
          {showIcon && <Mail className="size-3.5 text-brand shrink-0" />}
          <span>{displayText}</span>
        </a>
        {allowCopy && (
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Copy email address"
            aria-label="Copy support email address to clipboard"
          >
            {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
          </button>
        )}
      </div>
    );
  }

  if (variant === 'button') {
    return (
      <div className={cn('inline-flex items-center gap-2', className)}>
        <a
          href={mailtoHref}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border-2 border-foreground bg-foreground text-background font-bold text-xs shadow-hard hover:bg-foreground/90 transition-transform active:translate-y-0.5 touch-manipulation"
          aria-label={`Send email to ${user} at ${domain}`}
        >
          {showIcon && <Mail className="size-4 shrink-0" />}
          <span>{displayText}</span>
        </a>
        {allowCopy && (
          <button
            type="button"
            onClick={handleCopy}
            className="p-2 rounded-xl border-2 border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Copy email address"
            aria-label="Copy support email address to clipboard"
          >
            {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
          </button>
        )}
      </div>
    );
  }

  if (variant === 'minimal') {
    return (
      <a
        href={mailtoHref}
        className={cn('inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-brand transition-colors', className)}
        aria-label={`Send email to ${user} at ${domain}`}
      >
        {showIcon && <Mail className="size-3.5 shrink-0" />}
        <span>{displayText}</span>
      </a>
    );
  }

  // Default 'inline' link
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <a
        href={mailtoHref}
        className="text-foreground hover:text-brand font-medium underline underline-offset-2 transition-colors break-all"
        aria-label={`Send email to ${user} at ${domain}`}
      >
        {showIcon && <Mail className="size-3.5 inline mr-1 text-muted-foreground" />}
        <span>{displayText}</span>
      </a>
      {allowCopy && (
        <button
          type="button"
          onClick={handleCopy}
          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          title="Copy email address"
          aria-label="Copy support email address to clipboard"
        >
          {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
        </button>
      )}
    </span>
  );
}
