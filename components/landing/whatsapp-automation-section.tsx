'use client';

import {
  MessageSquare,
  ShieldCheck,
  CheckCheck,
  Check,
  Calendar,
  Building2,
  Clock,
  ArrowRight,
  ExternalLink,
  Ban,
  FileCheck,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Button, buttonVariants } from '@/components/ui/button';

export function WhatsAppAutomationSection() {
  const benefits = [
    {
      icon: ShieldCheck,
      title: 'Your Own Verified Business Number',
      description:
        'Connect via Meta Embedded Signup. Messages originate directly from your official WhatsApp Business profile, building trust with brand finance heads.',
    },
    {
      icon: FileCheck,
      title: 'Pre-Approved Utility Templates',
      description:
        'Sent using Meta-approved utility reminder templates that maintain a courteous, professional tone suitable for corporate accounts payable desks.',
    },
    {
      icon: Calendar,
      title: 'Automated Offset Cadence',
      description:
        'Scheduled automatically at 3 days before due, on the due date, and 3, 7, and 14 days overdue. Configure quiet hours to never send late at night.',
    },
    {
      icon: Building2,
      title: 'Routed to Finance Contacts',
      description:
        'Direct reminders to the brand accounts or finance desk who actually release vendor payments, rather than troubling the creative marketing lead.',
    },
    {
      icon: Ban,
      title: 'Auto-Halt & Dispute Protection',
      description:
        'Reminders stop automatically the second a milestone is marked paid, and pause immediately if a deliverable is disputed.',
    },
    {
      icon: CheckCheck,
      title: 'Live Timeline & Opt-Out Compliance',
      description:
        'Real-time delivery status (Sent, Delivered, Read) logged on your deal timeline. Opt-outs are strictly respected if a recipient replies STOP.',
    },
  ];

  const steps = [
    {
      step: '1',
      title: 'Connect your business account',
      description:
        'Authorize your Meta WhatsApp Business Account (WABA) in under two minutes via official embedded onboarding.',
    },
    {
      step: '2',
      title: 'Select pre-approved templates',
      description:
        'Choose approved reminder templates for upcoming, due-date, and overdue follow-up milestones.',
    },
    {
      step: '3',
      title: 'Reminders dispatch automatically',
      description:
        'PayTrail tracks due dates and sends timely follow-ups with invoice details and UPI scan-to-pay buttons.',
    },
  ];

  return (
    <section id="whatsapp" className="py-12 md:py-16 border-b-2 border-foreground/15 bg-background relative overflow-hidden">
      {/* Subtle brand glow (black/orange only) */}
      <div className="absolute top-1/4 right-0 -z-10 w-80 h-80 bg-brand/10 blur-3xl pointer-events-none overflow-hidden" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <MessageSquare className="size-3.5" />
            Official WhatsApp Business Platform
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
            Follow up where brands actually reply.
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
            Email inboxes are noisy and ignored. Deliver polite, scheduled payment reminders to brand finance contacts via your own verified WhatsApp Business number—with dynamic UPI links.
          </p>
        </div>

        {/* Showcase Grid: Chat Mockup (Left) + Benefits (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Custom Theme-Aware Chat Mockup (Our Own Styling) */}
          <div className="lg:col-span-6 rounded-2xl border-2 border-foreground bg-card shadow-hard overflow-hidden flex flex-col">
            {/* Chat Header */}
            <div className="p-3.5 sm:p-4 border-b-2 border-foreground bg-secondary/80 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="size-9 sm:size-10 rounded-xl bg-brand text-brand-foreground font-black flex items-center justify-center font-display border-2 border-foreground shadow-xs shrink-0">
                  AS
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-sm text-foreground truncate">Aarav Studio</span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shrink-0">
                      Verified Business
                    </span>
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono truncate">
                    To: Neha Sharma &bull; Nova Skincare Finance Desk
                  </div>
                </div>
              </div>
              <div className="font-mono text-[10px] text-muted-foreground px-2 py-1 rounded bg-background border border-border shrink-0">
                Official WABA
              </div>
            </div>

            {/* Chat Body Sequence */}
            <div className="p-4 sm:p-5 space-y-4 bg-secondary/20 dark:bg-background/50 text-xs">
              {/* Message 1: Outbound Friendly Reminder */}
              <div className="space-y-1 max-w-[90%] sm:max-w-[85%]">
                <div className="rounded-2xl rounded-tl-xs p-3.5 bg-card border-2 border-foreground/40 shadow-xs space-y-2">
                  <div className="font-mono text-[10px] uppercase font-bold text-muted-foreground">
                    Advance Milestone Notice &bull; -3 Days
                  </div>
                  <p className="text-foreground leading-relaxed">
                    Hello Neha, this is an advance reminder from <strong className="text-foreground">Aarav Studio</strong> regarding <strong className="text-foreground">Invoice #PT-2041</strong> for the Nova Skincare reel deliverable.
                  </p>
                  <div className="rounded-lg bg-secondary/60 dark:bg-card p-2 font-mono text-[11px] space-y-0.5 border border-border">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Milestone:</span>
                      <span className="font-bold text-foreground">50% Live Reel Payout</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Amount:</span>
                      <span className="font-bold text-foreground">₹1,00,000 (Incl. GST)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Due Date:</span>
                      <span className="font-bold text-brand-dark">Nov 5, 2026</span>
                    </div>
                  </div>
                  <div className="pt-1">
                    <div className="w-full py-1.5 px-3 rounded-md bg-brand-tint border border-brand/40 text-brand-dark font-mono text-[11px] font-bold text-center flex items-center justify-center gap-1.5">
                      <span>Pay ₹1,00,000 via UPI QR</span>
                      <ExternalLink className="size-3" />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground pl-1">
                  <span>10:15 AM</span>
                  <span>&bull;</span>
                  <span className="text-emerald-600 flex items-center gap-0.5 font-bold">
                    <CheckCheck className="size-3" /> Delivered
                  </span>
                </div>
              </div>

              {/* Message 2: Outbound Due Date Notice */}
              <div className="space-y-1 max-w-[90%] sm:max-w-[85%]">
                <div className="rounded-2xl rounded-tl-xs p-3.5 bg-card border-2 border-foreground/40 shadow-xs space-y-1.5">
                  <div className="font-mono text-[10px] uppercase font-bold text-brand-dark">
                    Due Today Reminder
                  </div>
                  <p className="text-foreground leading-relaxed">
                    Hi Neha, friendly reminder that <strong className="text-foreground">Invoice #PT-2041</strong> is scheduled for settlement today. Kindly let us know if any further tax documentation is required.
                  </p>
                </div>
                <div className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground pl-1">
                  <span>Due Date &bull; 11:30 AM</span>
                  <span>&bull;</span>
                  <span className="text-emerald-600 flex items-center gap-0.5 font-bold">
                    <CheckCheck className="size-3" /> Read
                  </span>
                </div>
              </div>

              {/* Message 3: Inbound Brand Response */}
              <div className="space-y-1 max-w-[90%] sm:max-w-[85%] ml-auto">
                <div className="rounded-2xl rounded-tr-xs p-3.5 bg-foreground text-background shadow-xs space-y-1">
                  <div className="font-mono text-[10px] uppercase font-bold text-background/70">
                    Neha &bull; Nova Skincare Finance
                  </div>
                  <p className="leading-relaxed">
                    &ldquo;Hi Aarav! Thanks for following up. The invoice was approved by accounts today. Disbursement is scheduled in our Friday payment batch.&rdquo;
                  </p>
                </div>
                <div className="flex items-center justify-end gap-1 font-mono text-[10px] text-muted-foreground pr-1">
                  <span>Friday Batch &bull; 2:45 PM</span>
                </div>
              </div>

              {/* Message 4: Payment Confirmation */}
              <div className="space-y-1 max-w-[90%] sm:max-w-[85%]">
                <div className="rounded-2xl rounded-tl-xs p-3.5 bg-card border-2 border-emerald-600 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase font-bold text-emerald-600">
                      Payment Settlement Confirmed
                    </span>
                    <span className="stamp-badge stamp-paid text-[9px] py-0.5 px-2">
                      PAID
                    </span>
                  </div>
                  <p className="text-foreground leading-relaxed">
                    Payment of ₹1,00,000 received via UPI transfer. Invoice #PT-2041 is now fully closed. Thank you for partnering with Aarav Studio!
                  </p>
                </div>
                <div className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground pl-1">
                  <span>Settled &bull; 4:20 PM</span>
                  <span>&bull;</span>
                  <span className="text-emerald-600 flex items-center gap-0.5 font-bold">
                    <CheckCheck className="size-3" /> Logged to Timeline
                  </span>
                </div>
              </div>
            </div>

            {/* Chat Footer Caption */}
            <div className="p-3 border-t-2 border-foreground bg-secondary/60 text-center font-mono text-[11px] text-muted-foreground">
              Styled theme-aware chat preview &bull; Simulated sequence with fictional parties
            </div>
          </div>

          {/* Right Column: 6 Benefit Points */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2">
              <h3 className="font-display text-2xl font-black tracking-tight text-foreground">
                Follow-ups that brands respect and answer.
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                PayTrail connects with the official WhatsApp Business Platform, letting you automate follow-ups through your authorized business credentials while keeping full control.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {benefits.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard flex flex-col justify-between space-y-2 hover:-translate-y-0.5 transition-transform"
                  >
                    <div className="size-8 rounded-lg bg-brand-tint border border-brand/30 flex items-center justify-center text-brand-dark">
                      <Icon className="size-4" />
                    </div>
                    <div>
                      <h4 className="font-display font-bold text-sm text-foreground">
                        {benefit.title}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        {benefit.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3-Step "How WhatsApp Reminders Work" Explainer */}
        <div className="rounded-2xl border-2 border-foreground bg-card p-6 sm:p-8 shadow-hard space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
            <div>
              <h3 className="font-display text-xl font-black text-foreground">
                How WhatsApp reminders work in 3 simple steps
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Setup takes under 2 minutes using Meta&apos;s standard Embedded Signup.
              </p>
            </div>
            <Link
              href="/signup"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'sm' }),
                'w-full sm:w-auto font-bold gap-1 min-h-[44px] sm:min-h-9 px-4 sm:px-3 text-sm sm:text-xs justify-center touch-manipulation'
              )}
            >
              Get started free
              <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {steps.map((s) => (
              <div key={s.step} className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="size-8 rounded-lg bg-brand text-brand-foreground font-display font-black text-sm flex items-center justify-center border-2 border-foreground shadow-xs">
                    {s.step}
                  </span>
                  <h4 className="font-display font-bold text-sm text-foreground">
                    {s.title}
                  </h4>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {s.description}
                </p>
              </div>
            ))}
          </div>

          {/* Contact Permission Note */}
          <div className="rounded-xl border border-border bg-secondary/50 p-3.5 text-xs text-muted-foreground flex items-start gap-2.5">
            <ShieldCheck className="size-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Permission &amp; Privacy Notice:</strong> PayTrail sends WhatsApp messages exclusively through the official WhatsApp Business Platform. Brands receive reminder notifications only when contact permission has been confirmed as part of your commercial collaboration agreement. All recipient opt-outs (e.g. replying STOP) are immediately respected.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
