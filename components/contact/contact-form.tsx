'use client';

import * as React from 'react';
import { useState, useTransition } from 'react';
import {
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Clock,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { siteConfig } from '@/lib/site-config';
import {
  submitContactInquiryAction,
  type ContactInquiryInput,
  type ContactActionResult,
} from '@/app/contact/actions';
import { TurnstileWidget } from '@/components/get-paid/turnstile-widget';
import { WhatsAppIcon } from '@/components/shared/social-icons';

interface ContactFormProps {
  initialEmail?: string;
  initialName?: string;
  defaultTopic?: 'billing' | 'technical' | 'feature_request' | 'other';
  className?: string;
}

export function ContactForm({
  initialEmail = '',
  initialName = '',
  defaultTopic = 'billing',
  className,
}: ContactFormProps) {
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [topic, setTopic] = useState<'billing' | 'technical' | 'feature_request' | 'other'>(defaultTopic);
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<{ id: string } | null>(null);

  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    setFieldErrors({});

    // Basic client checks
    const errors: Record<string, string> = {};
    if (!name.trim()) errors.name = 'Please enter your name.';
    if (!email.trim() || !email.includes('@')) errors.email = 'Please enter a valid email address.';
    if (!message.trim() || message.trim().length < 10) {
      errors.message = 'Please provide details (minimum 10 characters).';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    startTransition(async () => {
      const input: ContactInquiryInput = {
        name,
        email,
        topic,
        message,
        honeypot,
        turnstileToken,
      };

      try {
        let res: ContactActionResult | null = null;

        // 1. Try dedicated public API route (permanent endpoint, immune to deployment hash mismatches)
        try {
          const apiResponse = await fetch('/api/contact', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(input),
          });

          if (apiResponse.ok) {
            res = (await apiResponse.json()) as ContactActionResult;
          } else {
            const errData = await apiResponse.json().catch(() => null);
            if (errData && typeof errData === 'object' && 'error' in errData) {
              res = errData as ContactActionResult;
            }
          }
        } catch (apiErr) {
          console.warn('API route fallback triggered for contact submission', apiErr);
        }

        // 2. Fallback to Next.js Server Action if API route is not available
        if (!res) {
          res = await submitContactInquiryAction(input);
        }

        if (!res.success) {
          if (res.fieldErrors) {
            setFieldErrors(res.fieldErrors);
          }
          setGeneralError(res.error || 'Failed to submit inquiry. Please try again.');
          return;
        }

        setSubmittedTicket({ id: res.ticketId || 'PT-' + Date.now().toString(36).toUpperCase() });
        // Reset form
        setMessage('');
      } catch (err: unknown) {
        console.error('Contact form submission error:', err);
        setGeneralError(
          'Unable to send message right now. Please try again or reach out directly to our team via WhatsApp or email.'
        );
      }
    });
  };

  const handleReset = () => {
    setSubmittedTicket(null);
    setMessage('');
    setFieldErrors({});
    setGeneralError(null);
  };

  // Success view
  if (submittedTicket) {
    return (
      <div className={cn('p-6 sm:p-8 rounded-2xl border-2 border-emerald-600/30 bg-emerald-500/5 dark:bg-emerald-950/20 space-y-6 text-center sm:text-left', className)}>
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
          <div className="size-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-hard">
            <CheckCircle2 className="size-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display font-black text-xl text-foreground">
              Message Received!
            </h3>
            <p className="text-xs text-muted-foreground">
              Your inquiry has been logged in our support desk. A confirmation email has been dispatched to{' '}
              <strong className="text-foreground">{email}</strong>.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Ticket Reference:</span>
            <code className="font-mono font-bold text-foreground bg-muted px-2 py-0.5 rounded">
              {submittedTicket.id}
            </code>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Expected Turnaround:</span>
            <span className="font-semibold text-foreground flex items-center gap-1">
              <Clock className="size-3 text-brand" />
              {siteConfig.responseTimeNote}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Desk Hours:</span>
            <span className="text-muted-foreground">{siteConfig.supportHours}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          {siteConfig.hasWhatsApp && siteConfig.defaultWhatsAppUrl && (
            <a
              href={siteConfig.defaultWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-600/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold text-xs transition-colors min-h-[44px] touch-manipulation"
            >
              <WhatsAppIcon className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Need urgent help? Chat on WhatsApp</span>
            </a>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground transition-colors min-h-[44px] touch-manipulation"
          >
            Submit another message
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        'p-6 sm:p-8 rounded-2xl border-2 border-foreground/15 bg-card shadow-hard space-y-5',
        className
      )}
      noValidate
    >
      {/* General Alert */}
      {generalError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-xs space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{generalError}</span>
          </div>
          {siteConfig.hasWhatsApp && siteConfig.defaultWhatsAppUrl && (
            <div className="pt-0.5 pl-6.5">
              <a
                href={siteConfig.defaultWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-bold underline hover:opacity-80 transition-opacity"
              >
                <WhatsAppIcon className="size-3.5 shrink-0" />
                <span>Chat directly with us on WhatsApp</span>
              </a>
            </div>
          )}
        </div>
      )}

      {/* Anti-spam Honeypot (Visually Hidden, Traps Automated Bots) */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="website-field">Leave this empty</label>
        <input
          id="website-field"
          type="text"
          name="website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      {/* Grid: Name & Email */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Name */}
        <div className="space-y-1.5">
          <label htmlFor="contact-name" className="block text-xs font-bold uppercase tracking-wider text-foreground">
            Your Name <span className="text-destructive">*</span>
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Kunal Sharma"
            className={cn(
              'w-full px-3.5 py-2.5 rounded-xl border-2 bg-background text-foreground text-sm font-medium placeholder:text-muted-foreground/60 transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand min-h-[44px]',
              fieldErrors.name ? 'border-destructive' : 'border-foreground/15'
            )}
          />
          {fieldErrors.name && (
            <p className="text-[11px] text-destructive font-medium">{fieldErrors.name}</p>
          )}
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <label htmlFor="contact-email" className="block text-xs font-bold uppercase tracking-wider text-foreground">
            Email Address <span className="text-destructive">*</span>
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="kunal@example.com"
            className={cn(
              'w-full px-3.5 py-2.5 rounded-xl border-2 bg-background text-foreground text-sm font-medium placeholder:text-muted-foreground/60 transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand min-h-[44px]',
              fieldErrors.email ? 'border-destructive' : 'border-foreground/15'
            )}
          />
          {fieldErrors.email && (
            <p className="text-[11px] text-destructive font-medium">{fieldErrors.email}</p>
          )}
        </div>
      </div>

      {/* Topic Dropdown */}
      <div className="space-y-1.5">
        <label htmlFor="contact-topic" className="block text-xs font-bold uppercase tracking-wider text-foreground">
          What can we help you with? <span className="text-destructive">*</span>
        </label>
        <select
          id="contact-topic"
          value={topic}
          onChange={(e) =>
            setTopic(e.target.value as 'billing' | 'technical' | 'feature_request' | 'other')
          }
          className="w-full px-3.5 py-2.5 rounded-xl border-2 border-foreground/15 bg-background text-foreground text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand min-h-[44px]"
        >
          <option value="billing">Billing &amp; Subscriptions (Razorpay, Invoices, GST)</option>
          <option value="technical">Technical Support (WhatsApp Automation, Tools, Bugs)</option>
          <option value="feature_request">Feature Request &amp; Creator Feedback</option>
          <option value="other">General Inquiry &amp; Brand Partnerships</option>
        </select>
      </div>

      {/* Message */}
      <div className="space-y-1.5">
        <label htmlFor="contact-message" className="block text-xs font-bold uppercase tracking-wider text-foreground">
          Message Details <span className="text-destructive">*</span>
        </label>
        <textarea
          id="contact-message"
          rows={5}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Please describe your question or issue in detail. If referencing a specific brand deal or invoice, mention the invoice number or client name."
          className={cn(
            'w-full px-3.5 py-2.5 rounded-xl border-2 bg-background text-foreground text-sm font-medium placeholder:text-muted-foreground/60 transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand',
            fieldErrors.message ? 'border-destructive' : 'border-foreground/15'
          )}
        />
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{fieldErrors.message ? <span className="text-destructive">{fieldErrors.message}</span> : 'Minimum 10 characters'}</span>
          <span>{message.length} / 5000</span>
        </div>
      </div>

      {/* Cloudflare Turnstile Bot Challenge */}
      <div className="pt-1">
        <TurnstileWidget onVerify={(token) => setTurnstileToken(token)} />
      </div>

      {/* Submit Button */}
      <div className="pt-2">
        <button
          type="submit"
          disabled={isPending}
          className={cn(
            buttonVariants({ variant: 'brand', size: 'lg' }),
            'w-full font-bold gap-2 text-sm shadow-hard-orange min-h-[48px] touch-manipulation'
          )}
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Sending message...</span>
            </>
          ) : (
            <>
              <span>Send Message</span>
              <Send className="size-4" />
            </>
          )}
        </button>
      </div>

      <div className="flex items-center justify-center gap-2 pt-1 text-[11px] font-mono text-muted-foreground">
        <Clock className="size-3 text-brand shrink-0" />
        <span>{siteConfig.responseTimeNote} &bull; {siteConfig.supportHours}</span>
      </div>
    </form>
  );
}
