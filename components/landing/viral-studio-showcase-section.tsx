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
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

export function ViralStudioShowcaseSection() {
  const tools = [
    {
      icon: BookOpen,
      title: 'Viral Guide Playbooks',
      description:
        'Structured creator guides covering high-retention video pacing, hook psychology, and sponsored integration frameworks.',
      planBadge: 'Free: 1 Preview • Basic: Core • Pro: All',
      example: 'Example: "The 3-Second Retention Filter for Reel Hooks"',
    },
    {
      icon: Flame,
      title: 'Hook Library & Fill-in Templates',
      description:
        'A curated collection of tested opening hooks categorized by niche (tech, lifestyle, finance, beauty) with fill-in-the-blank structures.',
      planBadge: 'Free: 3 Samples • Basic & Pro: 60+ Hooks',
      example: '"Nobody talks about this, but if you do [action], here is why [outcome]..."',
    },
    {
      icon: Lightbulb,
      title: 'AI Content Idea Generator',
      description:
        'Generate fresh, tailored content concepts with video titles, hook angles, and outline beats for your specific creator niche.',
      planBadge: 'Pro Plan Exclusive (150 / mo)',
      example: 'Generates 3 angle variations + target audience appeal',
    },
    {
      icon: MessageSquareText,
      title: 'AI Caption Generator (with Hinglish)',
      description:
        'Generate compelling captions with customizable tone options (Conversational, Punchy, Professional, or natural Hinglish).',
      planBadge: 'Basic: 30 / mo • Pro: 200 / mo',
      example: 'Supports dual-script Hinglish tailored for Indian audiences',
    },
    {
      icon: Hash,
      title: 'AI Hashtag Generator',
      description:
        'Generates balanced semantic clusters grouped into broad, mid-tier, and niche hashtags tailored to your topic.',
      planBadge: 'Basic: 20 / mo • Pro: 150 / mo',
      example: 'Clustered by topic relevance for clean copy-pasting',
    },
    {
      icon: FolderHeart,
      title: 'Saved Library & Custom Folders',
      description:
        'Bookmark your favorite hook structures and generated concepts into organized campaign folders for upcoming shoots.',
      planBadge: 'Basic: 50 items • Pro: Unlimited & Folders',
      example: 'Organize by sponsor deal or content series',
    },
  ];

  return (
    <section id="studio" className="py-20 md:py-28 border-b-2 border-foreground/15 bg-background relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <Sparkles className="size-3.5" />
            Viral Content Studio
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-foreground">
            Tools to spark ideas, craft hooks, and stay consistent.
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl mx-auto">
            Alongside finance tracking, PayTrail includes a dedicated content toolkit designed to help you script better hooks, write captions faster, and brainstorm campaign concepts.
          </p>
        </div>

        {/* 6 Tool Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.title}
                className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard flex flex-col justify-between group hover:-translate-y-1 transition-transform space-y-5"
              >
                <div className="space-y-4">
                  {/* Top Bar: Icon + Plan Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="size-11 rounded-xl bg-brand-tint text-brand-dark border border-brand/30 flex items-center justify-center shrink-0">
                      <Icon className="size-5" />
                    </div>
                    <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-secondary text-foreground/80 border border-border text-right leading-tight">
                      {tool.planBadge}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                      {tool.title}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                </div>

                {/* Example Callout Box */}
                <div className="rounded-xl border border-border bg-secondary/40 p-3 font-mono text-[11px] text-foreground/80">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block mb-0.5">
                    Preview
                  </span>
                  <span className="italic">{tool.example}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Honest Disclosure & Pricing Anchor Bar */}
        <div className="rounded-2xl border-2 border-foreground bg-card p-6 shadow-hard flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 max-w-2xl">
            <Info className="size-5 text-brand shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-display font-bold text-sm text-foreground">
                Honest Creator Expectations
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Viral Studio provides structured frameworks and ideas to try, not guaranteed views, virality, or financial returns. Hashtag suggestions are AI-generated based on content themes, not real-time platform trend scraping.
              </p>
            </div>
          </div>
          <a
            href="#pricing"
            className={cn(
              buttonVariants({ variant: 'brand', size: 'default' }),
              'shrink-0 font-bold gap-2 text-xs w-full md:w-auto'
            )}
          >
            <span>Compare Studio Quotas in Pricing</span>
            <ArrowRight className="size-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
