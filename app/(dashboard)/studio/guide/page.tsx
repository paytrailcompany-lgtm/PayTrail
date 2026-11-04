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

  const filteredGuides = VIRAL_GUIDES.filter((guide) => {
    if (activeTopic === 'all') return true;
    return guide.topic === activeTopic;
  });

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
          Tactical blueprints on hook engineering, pacing curves, Hinglish storytelling, and sponsor integrations. No fluff, no fake virality promises.
        </p>
      </div>

      {/* 2. Topic Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
        {TOPICS.map((t) => {
          const isActive = activeTopic === t.id;
          return (
            <Link
              key={t.id}
              href={t.id === 'all' ? '/studio/guide' : `/studio/guide?topic=${t.id}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors ${
                isActive
                  ? 'bg-foreground text-background font-bold shadow-xs'
                  : 'bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-secondary'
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
          const isLocked =
            guide.tierRequired === 'pro'
              ? !isPro
              : guide.tierRequired === 'basic'
              ? !isBasicOrPro
              : false;

          return (
            <Card
              key={guide.slug}
              className={`border-2 border-foreground shadow-hard bg-card flex flex-col justify-between transition-all group ${
                isLocked ? 'opacity-90' : 'hover:-translate-y-0.5'
              }`}
            >
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-brand-tint text-brand-dark border border-brand/30">
                    {guide.topic.replace('_', ' ')}
                  </span>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-muted-foreground flex items-center gap-1">
                      <Clock className="size-3" />
                      {guide.readTimeMins} min read
                    </span>

                    {isLocked && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-secondary text-foreground/80 flex items-center gap-1">
                        <Lock className="size-2.5" />
                        {guide.tierRequired === 'pro' ? 'Pro Tier' : 'Basic Tier'}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <CardTitle className="text-base sm:text-lg font-bold text-foreground group-hover:text-brand transition-colors">
                    {guide.title}
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-2 line-clamp-3 leading-relaxed">
                    {guide.summary}
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="pt-0 border-t border-border mt-3 py-3 flex items-center justify-between">
                <span className="text-[11px] font-mono text-muted-foreground">
                  {guide.tierRequired === 'free'
                    ? 'Free Sample Playbook'
                    : guide.tierRequired === 'basic'
                    ? 'Basic & Pro Playbook'
                    : 'Pro Exclusive Playbook'}
                </span>

                <Link
                  href={`/studio/guide/${guide.slug}`}
                  className="text-xs font-mono font-bold text-brand hover:underline inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                >
                  {isLocked ? 'View Preview' : 'Read Playbook'}
                  <ArrowRight className="size-3" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

