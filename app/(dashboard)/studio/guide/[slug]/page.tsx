import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { normalizePlanId } from '@/lib/plans';
import { VIRAL_GUIDES } from '@/lib/studio-content/guides';
import { UpgradeGateCard } from '@/components/studio/upgrade-gate-card';
import { ArrowLeft, Clock, BookOpen, Share2 } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { guideSlugSchema } from '@/lib/validations/common';

export const dynamic = 'force-dynamic';

export default async function GuideReaderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const slugValidation = guideSlugSchema.safeParse(slug);
  if (!slugValidation.success) {
    notFound();
  }
  const cleanSlug = slugValidation.data;

  const supabase = await createClient();

  // Query database primary source of truth with graceful fallback
  const { data: dbGuide } = await supabase
    .from('studio_guides')
    .select('*')
    .eq('slug', cleanSlug)
    .single();

  const guide = dbGuide
    ? {
        slug: dbGuide.slug,
        title: dbGuide.title,
        topic: dbGuide.topic,
        summary: dbGuide.summary,
        readTimeMins: dbGuide.read_time_mins,
        tierRequired: dbGuide.tier_required as 'free' | 'basic' | 'pro',
        published: dbGuide.status === 'published',
        body: dbGuide.body,
      }
    : VIRAL_GUIDES.find((g) => g.slug === slug);

  if (!guide) {
    notFound();
  }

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

  const isLocked =
    guide.tierRequired === 'pro'
      ? !isPro
      : guide.tierRequired === 'basic'
      ? !isBasicOrPro
      : false;

  return (
    <article className="max-w-3xl mx-auto space-y-8">
      {/* 1. Back link */}
      <div>
        <Link
          href="/studio/guide"
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'sm' }),
            'text-xs font-mono font-medium text-muted-foreground hover:text-foreground gap-1 -ml-3 min-h-[44px] sm:min-h-8 touch-manipulation'
          )}
        >
          <ArrowLeft className="size-3.5" />
          Back to All Playbooks
        </Link>
      </div>

      {/* 2. Article Header */}
      <header className="space-y-4 pb-6 border-b-2 border-foreground">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-brand-tint text-brand-dark border border-brand/30">
            {guide.topic.replace('_', ' ')}
          </span>
          <span className="text-xs font-mono text-muted-foreground flex items-center gap-1">
            <Clock className="size-3" />
            {guide.readTimeMins} min read
          </span>
          <span className="text-xs font-mono text-muted-foreground">
            • Updated 2026
          </span>
        </div>

        <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-foreground leading-tight">
          {guide.title}
        </h1>

        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
          {guide.summary}
        </p>
      </header>

      {/* 3. Content Body or Upgrade Gate */}
      {isLocked ? (
        <div className="space-y-6">
          {/* Blurred Teaser preview */}
          <div className="relative">
            <div className="prose prose-zinc dark:prose-invert max-w-none text-xs sm:text-sm leading-relaxed space-y-4 opacity-30 select-none blur-[2px] pointer-events-none">
              <p>
                Algorithmic retention is decided almost entirely before second 4. If your viewer doesn&apos;t identify who this is for and why they should care within 90 frames, they swipe away—and the algorithm penalizes your distribution.
              </p>
              <p>
                Every high-performing opening combines three distinct sensory inputs: Visual Pattern Interrupt, Text Overlay Headlines, and Spoken Value Proposition.
              </p>
            </div>

            <div className="absolute inset-0 flex items-center justify-center">
              <UpgradeGateCard
                toolTitle={guide.title}
                toolDescription={`This tactical playbook is part of the PayTrail ${guide.tierRequired.toUpperCase()} library.`}
                requiredPlan={guide.tierRequired}
                benefits={[
                  guide.tierRequired === 'pro'
                    ? 'All 10 Core & Advanced Creator Playbooks'
                    : 'All 7 Core Creator Playbooks (Hooks, Pacing, Reels, Hinglish)',
                  'Full 60+ Hook & Template Library with 1-click copy',
                  'AI Caption & Hashtag Generators',
                  guide.tierRequired === 'pro' ? 'AI Content Idea Generator (150/mo)' : 'Save up to 50 items',
                ]}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="prose prose-zinc dark:prose-invert max-w-none text-xs sm:text-sm leading-relaxed space-y-6">
          {guide.body.split('\n\n').map((paragraph, idx) => {
            if (paragraph.startsWith('### ')) {
              return (
                <h2 key={idx} className="font-display text-xl sm:text-2xl font-bold text-foreground mt-8 mb-3">
                  {paragraph.replace('### ', '')}
                </h2>
              );
            }
            if (paragraph.startsWith('#### ')) {
              return (
                <h3 key={idx} className="text-base sm:text-lg font-bold text-foreground mt-6 mb-2">
                  {paragraph.replace('#### ', '')}
                </h3>
              );
            }
            if (paragraph.startsWith('- ')) {
              const items = paragraph.split('\n');
              return (
                <ul key={idx} className="list-disc pl-5 space-y-1.5 text-foreground/90 my-3">
                  {items.map((item, itemIdx) => (
                    <li key={itemIdx}>
                      {item.replace(/^- (\[ \])?/, '').trim()}
                    </li>
                  ))}
                </ul>
              );
            }
            if (paragraph.match(/^\d+\. /)) {
              const items = paragraph.split('\n');
              return (
                <ol key={idx} className="list-decimal pl-5 space-y-2 text-foreground/90 my-3">
                  {items.map((item, itemIdx) => (
                    <li key={itemIdx}>
                      {item.replace(/^\d+\. /, '').trim()}
                    </li>
                  ))}
                </ol>
              );
            }

            return (
              <p key={idx} className="text-foreground/90 leading-relaxed">
                {paragraph}
              </p>
            );
          })}
        </div>
      )}

      {/* 4. Footer Next Steps */}
      <footer className="pt-8 border-t border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs font-mono">
        <Link
          href="/studio/guide"
          className="text-brand font-bold hover:underline inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 touch-manipulation"
        >
          <ArrowLeft className="size-3" />
          More Playbooks
        </Link>
        <Link
          href="/studio/hooks"
          className="text-brand font-bold hover:underline inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 touch-manipulation"
        >
          Go to Hook Library
          <BookOpen className="size-3 ml-1" />
        </Link>
      </footer>
    </article>
  );
}
