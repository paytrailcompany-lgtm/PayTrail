'use client';

import {
  Sparkles,
  BookOpen,
  Flame,
  Lightbulb,
  MessageSquareText,
  Hash,
  FolderHeart,
  ArrowRight,
  Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { PRICING_PLANS } from '@/lib/plans';

export function ViralStudioShowcaseSection() {
  const basicStudio = PRICING_PLANS.basic.studio;
  const proStudio = PRICING_PLANS.pro.studio;

  const formatSavedBadge = (max: number) =>
    max === Infinity ? 'Unlimited' : `${max} items`;

  const tools = [
    {
      icon: BookOpen,
      title: 'Viral Guide Playbooks',
      description:
        'Structured guides on video pacing, hook psychology, and sponsored integration frameworks.',
      planBadge: `Free: 1 Preview • Basic: Core • Pro: All`,
    },
    {
      icon: Flame,
      title: 'Hook Library & Templates',
      description:
        'Tested opening hooks by niche (tech, lifestyle, finance, beauty) with fill-in-the-blank structures.',
      planBadge: `Free: 3 Samples • Basic: Core • Pro: Full (60+)`,
    },
    {
      icon: Lightbulb,
      title: 'AI Content Idea Generator',
      description:
        'Tailored content concepts with video titles, hook angles, and outline beats for your niche.',
      planBadge: `Pro Exclusive (${proStudio.ideasPerMonth} / mo)`,
    },
    {
      icon: MessageSquareText,
      title: 'AI Caption Generator (Hinglish)',
      description:
        'Captions with tone options (Conversational, Punchy, Professional, or natural Hinglish).',
      planBadge: `Basic: ${basicStudio.captionsPerMonth} / mo • Pro: ${proStudio.captionsPerMonth} / mo`,
    },
    {
      icon: Hash,
      title: 'AI Hashtag Generator',
      description:
        'Balanced broad, mid-tier, and niche hashtag clusters tailored to your content topic.',
      planBadge: `Basic: ${basicStudio.hashtagsPerMonth} / mo • Pro: ${proStudio.hashtagsPerMonth} / mo`,
    },
    {
      icon: FolderHeart,
      title: 'Saved Library & Folders',
      description:
        'Bookmark favorite hook structures and generated concepts into campaign folders.',
      planBadge: `Basic: ${formatSavedBadge(basicStudio.maxSavedItems)} • Pro: ${formatSavedBadge(proStudio.maxSavedItems)} & Folders`,
    },
  ];

  return (
    <section id="studio" className="py-12 md:py-16 border-b-2 border-foreground/15 bg-secondary/20 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
              <Sparkles className="size-3.5" />
              Bonus Benefit &bull; Viral Studio
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-foreground">
              Included content tools for paid subscribers.
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Alongside automated payment collection, Basic and Pro plans include playbooks, hooks, and AI writing utilities to speed up your workflow.
            </p>
          </div>
          <a
            href="#pricing"
            className={cn(
              buttonVariants({ variant: 'neo', size: 'sm' }),
              'shrink-0 font-bold gap-2 text-xs self-start md:self-auto min-h-[40px]'
            )}
          >
            <span>Compare quotas in Pricing</span>
            <ArrowRight className="size-3.5" />
          </a>
        </div>

        {/* 6 Compact Tool Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.title}
                className="rounded-xl border-2 border-foreground bg-card p-4 shadow-hard flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="size-9 rounded-lg bg-brand-tint text-brand-dark border border-brand/30 flex items-center justify-center shrink-0">
                      <Icon className="size-4" />
                    </div>
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-secondary text-foreground/85 border border-border text-right leading-snug">
                      {tool.planBadge}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold tracking-tight text-foreground">
                      {tool.title}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Honest Disclosure Note */}
        <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-start gap-2.5 text-xs text-muted-foreground">
          <Info className="size-4 text-brand shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-foreground">Honest note:</strong> Viral Studio provides structured frameworks and AI-assisted drafts—not guaranteed views, virality, or financial returns. All quotas are enforced from our central plan definitions.
          </p>
        </div>
      </div>
    </section>
  );
}
