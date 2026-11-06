import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { normalizePlanId } from '@/lib/plans';
import { VIRAL_GUIDES } from '@/lib/studio-content/guides';
import { BookOpen, Clock, Lock, Sparkles, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default async function ViralGuideCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user?.id || '')
    .single();

  const plan = normalizePlanId(profile?.plan);
  const isPro = plan === 'pro';
  const isBasicOrPro = plan === 'basic' || plan === 'pro';

  const TOPICS = [
    { id: 'all', label: 'All Playbooks' },
    { id: 'hooks', label: 'Hook Writing' },
    { id: 'retention', label: 'Retention & Pacing' },
    { id: 'formats', label: 'Content Formats' },
    { id: 'repurposing', label: 'Repurposing' },
    { id: 'consistency', label: 'Consistency' },
    { id: 'brand_deals', label: 'Working with Brands' },
    { id: 'analytics', label: 'Creator Analytics' },
  ];

  const activeTopic = topic || 'all';

  // Query database primary source of truth with graceful fallback
  let query = supabase
    .from('studio_guides')
    .select('*')
    .order('sort_order', { ascending: true });

  if (activeTopic !== 'all') {
    query = query.eq('topic', activeTopic);
  }

  const { data: dbGuides, error: dbError } = await query;
  const filteredGuides =
    !dbError && dbGuides && dbGuides.length > 0
      ? dbGuides.map((g) => ({
          slug: g.slug,
          title: g.title,
          topic: g.topic,
          summary: g.summary,
          readTimeMins: g.read_time_mins,
          tierRequired: g.tier_required as 'free' | 'basic' | 'pro',
          published: g.status === 'published',
          body: g.body,
        }))
      : VIRAL_GUIDES.filter((guide) => (activeTopic === 'all' ? true : guide.topic === activeTopic));

  return (
    <div className="space-y-8">
      {/* 1. Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
          <BookOpen className="size-3 text-brand" />
          Field-Tested Creator Playbooks
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          The Viral Guide
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-3xl leading-relaxed">
          Operational blueprints, retention mechanics, and Indian creator workflows to build authority and produce high-converting brand deliverables.
        </p>
      </div>

      {/* 2. Topic Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-1">
        {TOPICS.map((t) => {
          const isActive = activeTopic === t.id;
          return (
            <Link
              key={t.id}
              href={t.id === 'all' ? '/studio/guide' : `/studio/guide?topic=${t.id}`}
              className={`px-3.5 py-2 sm:px-3 sm:py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors min-h-[38px] sm:min-h-0 flex items-center touch-manipulation ${
                isActive
                  ? 'bg-brand text-brand-foreground font-semibold shadow-xs'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>

      {/* 3. Guides Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredGuides.map((guide) => {
          const isFreeGuide = guide.tierRequired === 'free';
          const isProOnly = guide.tierRequired === 'pro';

          // Access logic:
          // Free users: only 'free' guide is accessible
          // Basic users: 'free' and 'basic' guides accessible
          // Pro users: all accessible
          const isUnlocked = isFreeGuide || (isBasicOrPro && !isProOnly) || isPro;

          return (
            <Link
              key={guide.slug}
              href={`/studio/guide/${guide.slug}`}
              className="group block"
            >
              <Card className="h-full border-2 border-border group-hover:border-foreground transition-all duration-200 group-hover:-translate-y-0.5 bg-card flex flex-col justify-between">
                <CardHeader className="space-y-3 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-muted text-muted-foreground">
                      {guide.topic.replace('_', ' ')}
                    </span>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-muted-foreground flex items-center gap-1">
                        <Clock className="size-3" />
                        {guide.readTimeMins} min read
                      </span>

                      {!isUnlocked && (
                        <span className="font-mono text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-brand-tint border border-brand/30 text-brand-dark flex items-center gap-1">
                          <Lock className="size-2.5 text-brand" />
                          {isProOnly ? 'Pro' : 'Basic'}
                        </span>
                      )}

                      {isUnlocked && isFreeGuide && (
                        <span className="font-mono text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                          Free Preview
                        </span>
                      )}
                    </div>
                  </div>

                  <CardTitle className="font-display text-base sm:text-lg font-bold group-hover:text-brand transition-colors line-clamp-2">
                    {guide.title}
                  </CardTitle>

                  <CardDescription className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                    {guide.summary}
                  </CardDescription>
                </CardHeader>

                <CardContent className="pt-0">
                  <div className="pt-3 border-t border-border flex items-center justify-between text-xs font-semibold text-foreground group-hover:text-brand">
                    <span>Read playbook</span>
                    <ArrowRight className="size-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
