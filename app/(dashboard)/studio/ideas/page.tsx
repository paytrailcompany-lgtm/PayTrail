import { createClient } from '@/lib/supabase/server';
import { normalizePlanId } from '@/lib/plans';
import { getStudioQuotaStatus } from '@/lib/security/studio-access';
import { IdeaGeneratorClient } from '@/components/studio/idea-generator-client';
import { UpgradeGateCard } from '@/components/studio/upgrade-gate-card';
import { Lightbulb } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function IdeaGeneratorPage() {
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

  if (!isPro || !user) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <Lightbulb className="size-3 text-brand" />
            AI Concept Engine
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            Idea Generator
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
            Generate 5 structured content concepts tailored to your niche, audience, and format with tested hook angles.
          </p>
        </div>

        <UpgradeGateCard
          toolTitle="AI Content Idea Generator"
          toolDescription="The Content Idea Generator is exclusive to PayTrail Pro creators (fair-use 150 generations per month)."
          requiredPlan="pro"
          benefits={[
            'Generate 5 structured content concepts (hooks, outline beats, suggested formats)',
            'Platform-tailored ideas for Reels, YouTube Shorts, Long-form, and X threads',
            'Audience-aware angle matching for tech, finance, career, lifestyle, and fitness',
            'Save directly to custom creator folders and organize your production pipeline',
          ]}
        />
      </div>
    );
  }

  const quota = await getStudioQuotaStatus(user.id, 'ideas');

  const { data: folders } = await supabase
    .from('studio_folders')
    .select('id, name')
    .eq('user_id', user.id)
    .order('name');

  return (
    <div className="space-y-8">
      {/* 1. Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
          <Lightbulb className="size-3 text-brand" />
          AI Concept Engine
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          Idea Generator
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
          Generate 5 structured content concepts tailored to your niche, audience, and format with tested hook angles.
        </p>
      </div>

      {/* 2. Interactive Generator */}
      <IdeaGeneratorClient quota={quota} folders={folders || []} />
    </div>
  );
}

