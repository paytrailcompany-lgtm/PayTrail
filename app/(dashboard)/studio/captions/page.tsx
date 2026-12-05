import { createClient } from '@/lib/supabase/server';
import { normalizePlanId } from '@/lib/plans';
import { getStudioQuotaStatus } from '@/lib/security/studio-access';
import { CaptionGeneratorClient } from '@/components/studio/caption-generator-client';
import { UpgradeGateCard } from '@/components/studio/upgrade-gate-card';
import { FileText } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function CaptionGeneratorPage() {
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
            <FileText className="size-3 text-brand" />
            AI Caption Drafter
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            Caption Generator
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
            Generate 3 tonal caption variations with integrated hooks, calls-to-action, and conversational Hinglish support.
          </p>
        </div>

        <UpgradeGateCard
          toolTitle="AI Caption Generator"
          toolDescription="The Caption Generator is included with PayTrail Basic (15/mo) and Pro (200/mo) tiers."
          requiredPlan="basic"
          benefits={[
            'Generate 3 distinct creative variations per prompt (Hook, Story, Direct)',
            'Full support for natural Indian Hinglish voice and tone styling',
            'Integrated high-converting call-to-actions and semantic hashtags',
            'Direct one-click copy and save to creator workspace',
          ]}
        />
      </div>
    );
  }

  const quota = await getStudioQuotaStatus(user.id, 'captions');

  return (
    <div className="space-y-8">
      {/* 1. Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
          <FileText className="size-3 text-brand" />
          AI Caption Drafter
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          Caption Generator
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
          Generate 3 tonal caption variations with integrated hooks, calls-to-action, and conversational Hinglish support.
        </p>
      </div>

      {/* 2. Client Workspace */}
      <CaptionGeneratorClient quota={quota} />
    </div>
  );
}

