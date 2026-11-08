import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import {
  normalizePlanId,
  getStudioEntitlements,
  PRICING_PLANS,
} from '@/lib/plans';
import { HOOK_LIBRARY } from '@/lib/studio-content/hooks';
import { TodaysHookCard } from '@/components/studio/todays-hook-card';
import {
  Sparkles,
  BookOpen,
  Anchor,
  Lightbulb,
  FileText,
  Hash,
  Bookmark,
  ArrowRight,
  Lock,
  Zap,
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

function getTodaysHook() {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24
  );
  return HOOK_LIBRARY[dayOfYear % HOOK_LIBRARY.length] || HOOK_LIBRARY[0];
}

export default async function StudioHubPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, plan')
    .eq('id', user?.id || '')
    .single();

  const planId = normalizePlanId(profile?.plan);
  const entitlements = getStudioEntitlements(planId);
  const planConfig = PRICING_PLANS[planId];

  // Daily hook selection based on day of year
  const todaysHook = getTodaysHook();

  const TOOLS = [
    {
      title: 'Viral Guide',
      description: '10 practical playbooks on hooks, pacing, retention, and working with Indian sponsors.',
      href: '/studio/guide',
      icon: BookOpen,
      badge: 'Playbooks',
      locked: false,
      tierNote: entitlements.guideAccess === 'all' ? 'All Guides Unlocked' : entitlements.guideAccess === 'core' ? 'Core Guides Unlocked' : '1 Preview Guide',
    },
    {
      title: 'Hook Library',
      description: '60+ tested hooks and fill-in templates filterable by niche, platform, and psychological style.',
      href: '/studio/hooks',
      icon: Anchor,
      badge: 'Library',
      locked: false,
      tierNote: entitlements.hooksAccess === 'all' ? 'All 60+ Hooks Unlocked' : '3 Sample Hooks',
    },
    {
      title: 'Idea Generator',
      description: 'Generate high-concept content ideas with hook lines, outline beats, and format suggestions.',
      href: '/studio/ideas',
      icon: Lightbulb,
      badge: 'AI Powered',
      locked: entitlements.ideasPerMonth === 0,
      tierNote: entitlements.ideasPerMonth > 0 ? `${entitlements.ideasPerMonth} ideas/mo` : 'Requires Pro',
    },
    {
      title: 'Caption Generator',
      description: 'Create 3 tailored caption variations across funny, bold, professional, and Hinglish tones.',
      href: '/studio/captions',
      icon: FileText,
      badge: 'AI Powered',
      locked: entitlements.captionsPerMonth === 0,
      tierNote: entitlements.captionsPerMonth > 0 ? `${entitlements.captionsPerMonth} captions/mo` : 'Requires Basic+',
    },
    {
      title: 'Hashtag Generator',
      description: 'Generate semantically balanced broad, mid-tier, and niche hashtag clusters without fake counts.',
      href: '/studio/hashtags',
      icon: Hash,
      badge: 'AI Powered',
      locked: entitlements.hashtagsPerMonth === 0,
      tierNote: entitlements.hashtagsPerMonth > 0 ? `${entitlements.hashtagsPerMonth} sets/mo` : 'Requires Basic+',
    },
    {
      title: 'Saved & Folders',
      description: 'Your swipe file of favorite hooks, drafted concepts, and categorized idea folders.',
      href: '/studio/saved',
      icon: Bookmark,
      badge: 'Library',
      locked: false,
      tierNote: entitlements.maxSavedItems === Infinity ? 'Unlimited Saves + Folders' : entitlements.maxSavedItems > 0 ? `Up to ${entitlements.maxSavedItems} items` : 'Read-only on Free',
    },
  ];

  return (
    <div className="space-y-10">
      {/* 1. Header Welcome Banner */}
      <div className="rounded-2xl border-2 border-foreground bg-card p-6 sm:p-8 shadow-hard relative overflow-hidden">
        <div className="max-w-2xl space-y-3 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <Sparkles className="size-3 text-brand" />
            Viral Studio Toolkit
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-foreground">
            Craft Content That Stops the Scroll.
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Tested formats, high-retention hook formulas, and AI drafting tools designed specifically for Indian creators managing brand deals and audience growth.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <span className="text-xs font-mono font-bold bg-secondary px-3 py-1.5 rounded-lg border border-border text-foreground">
              Current Tier:{' '}
              <span className="text-brand uppercase">{planConfig.name}</span>
            </span>

            {planId !== 'pro' && (
              <Link
                href="/#pricing"
                className={cn(
                  buttonVariants({ size: 'sm' }),
                  'bg-brand text-brand-foreground hover:bg-brand-dark font-bold text-xs gap-1 border-2 border-foreground shadow-xs'
                )}
              >
                <Zap className="size-3" />
                Upgrade to {planId === 'free' ? 'Basic or Pro' : 'Pro'}
              </Link>
            )}
          </div>
        </div>

        {/* Subtle decorative background watermark */}
        <div className="absolute -right-8 -bottom-10 opacity-5 pointer-events-none select-none">
          <Sparkles className="size-64 text-foreground" />
        </div>
      </div>

      {/* 2. Today's Hook Daily Habit */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <Anchor className="size-4 text-brand" />
            Daily Habit: Today&apos;s Hook
          </h2>
          <Link
            href="/studio/hooks"
            className="text-xs font-mono font-bold text-brand hover:underline inline-flex items-center gap-1"
          >
            Explore all 60+ hooks
            <ArrowRight className="size-3" />
          </Link>
        </div>
        <TodaysHookCard hook={todaysHook} />
      </div>

      {/* 3. Studio Toolkit Launchpad */}
      <div className="space-y-4">
        <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-muted-foreground">
          Creation & Strategy Tools
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <Card
                key={tool.title}
                className="border-2 border-foreground shadow-hard bg-card hover:-translate-y-0.5 transition-transform flex flex-col justify-between group"
              >
                <CardHeader className="space-y-3 pb-3">
                  <div className="flex items-center justify-between">
                    <div className="size-10 rounded-xl bg-brand-tint border border-brand/30 flex items-center justify-center text-brand-dark group-hover:bg-brand group-hover:text-brand-foreground transition-colors">
                      <Icon className="size-5" />
                    </div>

                    <div className="flex items-center gap-1.5">
                      {tool.locked && (
                        <span className="p-1 rounded bg-secondary text-muted-foreground">
                          <Lock className="size-3" />
                        </span>
                      )}
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-secondary text-foreground/80">
                        {tool.badge}
                      </span>
                    </div>
                  </div>

                  <div>
                    <CardTitle className="text-base font-bold text-foreground">
                      {tool.title}
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {tool.description}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="pt-0 border-t border-border mt-3 py-3 flex items-center justify-between text-xs font-mono">
                  <span className="text-[11px] text-muted-foreground">
                    {tool.tierNote}
                  </span>

                  <Link
                    href={tool.href}
                    className="font-bold text-brand hover:underline inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                  >
                    Open
                    <ArrowRight className="size-3" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
