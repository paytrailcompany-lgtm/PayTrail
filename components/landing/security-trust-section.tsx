'use client';

import {
  ShieldCheck,
  Lock,
  ArrowRightLeft,
  UserCheck,
  Ban,
  Sliders,
} from 'lucide-react';

export function SecurityTrustSection() {
  const securityPillars = [
    {
      icon: Lock,
      title: 'Tenant Row-Level Isolation',
      description:
        'Your deals, invoices, and client contact information are strictly isolated at the database level using Supabase Row Level Security (RLS). No creator can ever view another creator’s records.',
    },
    {
      icon: ShieldCheck,
      title: 'AES-256-GCM Encryption',
      description:
        'Sensitive creator credentials—including your bank account numbers, PAN information, and Meta WhatsApp Business access tokens—are encrypted at rest using industry-standard AES-256-GCM.',
    },
    {
      icon: ArrowRightLeft,
      title: 'We Never Hold Your Money',
      description:
        'PayTrail is not an escrow service or payment intermediary. Payments from brand accounts desks flow directly into your own bank account or UPI VPA with zero platform hold.',
    },
    {
      icon: Ban,
      title: 'Opt-Out & Privacy Respect',
      description:
        'All automated messaging honors recipient preferences. Brand contacts can reply STOP at any moment, and PayTrail will immediately halt future automated WhatsApp reminders for that milestone.',
    },
    {
      icon: Sliders,
      title: 'Full Scheduling Control',
      description:
        'You remain completely in control. Customize reminder offsets, toggle between email and WhatsApp, set quiet hours to block weekend messages, and pause follow-ups with one click.',
    },
    {
      icon: UserCheck,
      title: 'Official Platform APIs',
      description:
        'We integrate exclusively through official, documented channels—the official Meta WhatsApp Business Platform for WhatsApp and verified Resend infrastructure for email delivery.',
    },
  ];

  return (
    <section className="py-12 md:py-16 border-b-2 border-foreground/15 bg-secondary/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <ShieldCheck className="size-3.5" />
            Security &amp; Privacy Architecture
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
            Built to protect your finances and your relationships.
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl mx-auto">
            We treat your client contracts, payment terms, and business contacts with strict technical safeguards and transparent operational boundaries.
          </p>
        </div>

        {/* 6 Security Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {securityPillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard flex flex-col justify-between group hover:-translate-y-1 transition-transform space-y-4"
              >
                <div className="space-y-3">
                  <div className="size-11 rounded-xl bg-foreground text-background flex items-center justify-center">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                    {pillar.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {pillar.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Factual Disclaimer Banner */}
        <div className="rounded-xl border border-border bg-card p-4 text-center font-mono text-xs text-muted-foreground max-w-3xl mx-auto">
          Factual technical architecture &bull; Authenticated access required &bull; Direct-to-bank settlement &bull; No unauthorized data sharing
        </div>
      </div>
    </section>
  );
}
