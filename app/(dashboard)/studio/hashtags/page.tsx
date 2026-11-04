import { createClient } from '@/lib/supabase/server';
import { normalizePlanId } from '@/lib/plans';
import { getStudioQuotaStatus } from '@/lib/security/studio-access';
import { HashtagGeneratorClient } from '@/components/studio/hashtag-generator-client';
import { UpgradeGateCard } from '@/components/studio/upgrade-gate-card';
import { Hash } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function HashtagGeneratorPage() {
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
  const isFree = plan === 'free';

  if (isFree || !user) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
            <Hash className="size-3 text-brand" />
            Strategic Keyword Clustering
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            Hashtag Generator
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
            Generate semantically balanced broad, mid-tier, and niche hashtag clusters without invented metrics or spam tags.
          </p>
        </div>

        <UpgradeGateCard
          toolTitle="AI Hashtag Generator"
          toolDescription="The Hashtag Generator is included with PayTrail Basic (20/mo) and Pro (150/mo) tiers."
          requiredPlan="basic"
          benefits={[
            'Balanced broad (reach), mid-tier (community), and niche (high-intent) sets',
            'Organized into distinct purpose groups with 1-click set copy',
            'No fabricated follower or post counts—pure semantic keyword clustering',
            'Save favorite sets directly to your creator workspace',
          ]}
        />
      </div>
    );
  }

  const quota = await getStudioQuotaStatus(user.id, 'hashtags');

  return (
    <div className="space-y-8">
      {/* 1. Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
          <Hash className="size-3 text-brand" />
          Strategic Keyword Clustering
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          Hashtag Generator
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
          Generate semantically balanced broad, mid-tier, and niche hashtag clusters without invented metrics or spam tags.
        </p>
      </div>

      {/* 2. Client Workspace */}
      <HashtagGeneratorClient quota={quota} />
    </div>
  );
}

