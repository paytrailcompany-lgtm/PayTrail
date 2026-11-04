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
} from 'lucide-react';

export function FeaturesGridSection() {
  const coreFeatures = [
    {
      icon: FileText,
      title: 'Deal & Deliverable Tracker',
      description:
        'Track every brand collaboration, UGC agreement, and sponsorship in one place with deliverables, deadlines, and contract PDFs.',
      badge: 'Live',
    },
    {
      icon: Split,
      title: 'Milestone Payments',
      description:
        'Never shoot without an advance. Split brand deals into 50% advance on signing and 50% on reel delivery, each with independent due dates.',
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
      icon: Mail,
      title: 'Automated Email Chaser',
      description:
        'Polite, legally sound payment reminders sent on an automated schedule directly to brand finance desks, skipping intermediary agents.',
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
      icon: QrCode,
      title: 'UPI Payment Links & QR Codes',
      description:
        'Dynamic UPI QR codes embedded directly onto invoice PDFs so brand accounts managers can scan and pay instantly via Google Pay or PhonePe.',
      badge: 'Live',
    },
  ];

  const comingSoonFeatures = [
    {
      icon: ShieldAlert,
      title: 'Brand Payment Reliability Score',
      description:
        'Crowd-sourced payment reliability metrics showing how reliably each Indian brand pays before you sign a contract or shoot content.',
      badge: 'Coming soon',
      image: '/images/brand-score.webp',
      imageAlt: 'Magnifying glass inspecting a brand storefront with a 98 reliability score badge',
    },
    {
      icon: MessageSquare,
      title: 'WhatsApp Follow-up Reminders',
      description:
        'Direct reminder notifications via official WhatsApp Business API when finance email reminders go unnoticed by busy agency leads.',
      badge: 'Coming soon',
      image: '/images/whatsapp-reminders.webp',
      imageAlt: 'Smartphone displaying WhatsApp payment follow-up reminders and scheduled alerts',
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
    <section id="features" className="py-20 md:py-28 border-b-2 border-foreground/15 bg-secondary/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <Sparkles className="size-3.5" />
            Built for Creator Financial Independence
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
            Everything You Need to Get Paid on Time
          </h2>
          <p className="text-base text-muted-foreground leading-relaxed">
            Engineered specifically around how Indian influencer agencies and brand accounts departments actually operate.
          </p>
        </div>

        {/* Core Live Features Grid (6 cards) */}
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
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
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

        {/* Viral Studio Spotlight Banner */}
        <div className="rounded-2xl border-2 border-brand bg-card p-6 md:p-8 shadow-hard-orange relative overflow-hidden">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand text-brand-foreground text-xs font-mono font-bold uppercase tracking-wider">
                <Sparkles className="size-3.5" />
                New: Viral Content Studio
              </div>
              <h3 className="font-display text-2xl md:text-3xl font-black tracking-tight text-foreground">
                High-Conversion Content Tools for Creators
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Step-by-step written playbooks, a filterable library of 60+ tested hooks, plus AI concept, caption, and hashtag generators fine-tuned for Indian creators.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-muted text-foreground border border-border">
                  10 Playbooks
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-muted text-foreground border border-border">
                  60+ Hooks & Templates
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-muted text-foreground border border-border">
                  Hinglish-Aware AI Captions
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-muted text-foreground border border-border">
                  Semantic Hashtag Clusters
                </span>
              </div>
            </div>
            <div className="shrink-0 w-full md:w-auto">
              <a
                href="#pricing"
                className="inline-flex items-center justify-center w-full md:w-auto px-5 py-3 rounded-xl bg-brand hover:bg-brand-dark text-white font-bold text-xs shadow-hard border-2 border-foreground gap-2 transition-transform hover:-translate-y-0.5"
              >
                <span>Explore Studio Tiers</span>
                <Sparkles className="size-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Coming Soon Features Section */}
        <div className="space-y-6 pt-6">
          <div className="flex items-center gap-3">
            <h3 className="font-display text-xl font-bold tracking-tight text-foreground">
              Roadmap Innovations
            </h3>
            <span className="font-mono text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-brand text-brand-foreground border border-foreground shadow-xs">
              Coming soon
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {comingSoonFeatures.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border-2 border-dashed border-foreground/40 bg-card/60 p-6 shadow-hard flex flex-col justify-between group hover:-translate-y-1 transition-transform relative overflow-hidden"
                >
                  <div className="space-y-4">
                    {feat.image ? (
                      <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-border bg-muted">
                        <Image
                          src={feat.image}
                          alt={feat.imageAlt || feat.title}
                          fill
                          sizes="(max-width: 768px) 100vw, 300px"
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        <div className="absolute top-2.5 right-2.5 font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-brand text-brand-foreground border border-foreground">
                          Coming soon
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="size-11 rounded-xl bg-brand-tint text-brand-dark border border-brand/30 flex items-center justify-center">
                          <Icon className="size-5" />
                        </div>
                        <span className="font-mono text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-brand text-brand-foreground border border-foreground">
                          Coming soon
                        </span>
                      </div>
                    )}

                    <h4 className="font-display text-base font-bold tracking-tight text-foreground">
                      {feat.title}
                    </h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {feat.description}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-border/80 font-mono text-[11px] text-brand-dark font-semibold">
                    &bull; Included in Pro Plan
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

