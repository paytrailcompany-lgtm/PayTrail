import { createClient } from '@/lib/supabase/server';
import { normalizePlanId } from '@/lib/plans';
import { HOOK_LIBRARY, type StudioHook } from '@/lib/studio-content/hooks';
import { HookLibraryClient } from '@/components/studio/hook-library-client';
import { Anchor } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function HookLibraryPage() {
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

  // Query database primary source of truth with graceful fallback
  const { data: dbHooks } = await supabase
    .from('studio_hooks')
    .select('*')
    .order('created_at', { ascending: false });

  const hooks =
    dbHooks && dbHooks.length > 0
      ? dbHooks.map((h) => ({
          id: h.id,
          text: h.text,
          isTemplate: h.is_template,
          niche: h.niche as StudioHook['niche'],
          platform: h.platform as StudioHook['platform'],
          goal: h.goal as StudioHook['goal'],
          style: h.style as StudioHook['style'],
          tierRequired: h.tier_required as StudioHook['tierRequired'],
        }))
      : HOOK_LIBRARY;

  // Fetch user's saved hooks to show bookmark status
  let savedHookTitles: string[] = [];
  if (user) {
    const { data: savedItems } = await supabase
      .from('studio_saved_items')
      .select('title')
      .eq('user_id', user.id)
      .eq('type', 'hook');
    savedHookTitles = savedItems?.map((i) => i.title) || [];
  }

  return (
    <div className="space-y-8">
      {/* 1. Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
          <Anchor className="size-3 text-brand" />
          The Hook & Template Vault
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          Hook Library
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-3xl leading-relaxed">
          Over 60 original, high-retention opening lines and customizable fill-in-the-blank templates. Filter by content goal, psychological trigger, and platform.
        </p>
      </div>

      {/* 2. Client Explorer */}
      <HookLibraryClient
        allHooks={hooks}
        plan={plan}
        savedHookTexts={savedHookTitles}
      />
    </div>
  );
}

