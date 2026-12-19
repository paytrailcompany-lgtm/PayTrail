'use client';

import Image from 'next/image';
import {
  FileText,
  Split,
  Receipt,
  Mail,
  BarChart3,
  QrCode,
  ShieldAlert,
  MessageSquare,
  Bot,
  Sparkles,
  Clock,
  ShieldCheck,
} from 'lucide-react';

export function FeaturesGridSection() {
  const coreFeatures = [
    {
      icon: MessageSquare,
      title: 'Official WhatsApp Business Reminders',
      description:
        'Deliver polite, pre-approved reminder templates directly from your own verified WhatsApp Business number with embedded UPI pay buttons.',
      badge: 'Live',
    },
    {
      icon: Mail,
      title: 'Automated Email Follow-ups',
      description:
        'Polite, legally sound payment reminders sent on an automated schedule directly to brand finance desks, skipping intermediary agents.',
      badge: 'Live',
    },
    {
      icon: Clock,
      title: 'Reminder Rules & Quiet Hours',
      description:
        'Customize notification cadences (-3 days, due date, +3, +7, +14 days). Set quiet hours so brands are never messaged during weekends or late nights.',
      badge: 'Live',
    },
    {
      icon: FileText,
      title: 'Deal & Deliverable Tracker',
      description:
        'Track every brand collaboration, UGC agreement, and sponsorship in one place with deliverables, deadlines, and contract PDFs.',
      badge: 'Live',
    },
    {
      icon: Split,
      title: 'Milestone Payments Engine',
      description:
        'Never shoot without an advance. Split deals into advance, on-posting, and final completion milestones with independent due dates.',
      badge: 'Live',
    },
    {
      icon: Receipt,
      title: 'GST & TDS Compliant Invoices',
      description:
        'Auto-calculates intra-state (CGST+SGST) vs inter-state (IGST) 18% tax and Sec 194J 10% TDS deductions. Generates clean A4 PDFs.',
      badge: 'Live',
    },
    {
      icon: QrCode,
      title: 'Dynamic UPI QR & VPAs',
      description:
        'Dynamic UPI QR codes embedded directly onto invoice PDFs so brand accounts managers can scan and pay instantly via BHIM, GPay, or PhonePe.',
      badge: 'Live',
    },
    {
      icon: BarChart3,
      title: 'Creator Cashflow Dashboard',
      description:
        'Real-time metrics on total outstanding receivables, overdue invoices, collected payouts this month, and pending milestone balances.',
      badge: 'Live',
    },
    {
      icon: ShieldCheck,
      title: 'Brand Approval Portal',
      description:
        'Secure, tokenized client view where brand contacts can inspect deliverables, approve milestone completions, or log payment reference IDs.',
      badge: 'Live',
    },
  ];

  const comingSoonFeatures = [
    {
      icon: ShieldAlert,
      title: 'Brand Payment Reliability Score',
      description:
        'Crowdsourced payment reliability metrics showing how promptly each Indian brand pays before you sign a contract or shoot content.',
      badge: 'Coming soon',
      image: '/images/brand-score.webp',
      imageAlt: 'Magnifying glass inspecting a brand storefront with a reliability score badge',
    },
    {
      icon: Bot,
      title: 'AI Dispute & Negotiation Drafter',
      description:
        'Instant AI generation of polite yet legally assertive responses when brands demand unpaid revisions or delay payment past terms.',
      badge: 'Coming soon',
      image: '/images/ai-dispute.webp',
      imageAlt: 'AI agreement negotiation and dispute resolution with legal scales and contract validation',
    },
  ];

  return (
    <section id="features" className="py-12 md:py-16 border-b-2 border-foreground/15 bg-secondary/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <Sparkles className="size-3.5" />
            Built for Creator Financial Independence
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
            Everything You Need to Get Paid on Time
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed max-w-2xl mx-auto">
            Engineered specifically around how Indian influencer agencies and brand accounts departments actually operate.
          </p>
        </div>

        {/* Core Live Features Grid (9 cards) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {coreFeatures.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard flex flex-col justify-between group hover:-translate-y-1 transition-transform"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="size-11 rounded-xl bg-foreground text-background flex items-center justify-center">
                      <Icon className="size-5" />
                    </div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                      {feat.badge}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                    {feat.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Compact Planned Roadmap Strip */}
        <div className="rounded-xl border border-dashed border-foreground/40 bg-card/70 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand text-brand-foreground border border-foreground">
              Coming soon
            </span>
            <span className="font-semibold text-foreground">
              Roadmap:
            </span>
            <span className="text-muted-foreground">
              Brand Payment Reliability Scores &bull; AI Dispute &amp; Negotiation Drafter &bull; Income Proof Certificates
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
