import { createClient } from '@/lib/supabase/server';
import { normalizePlanId, getStudioEntitlements } from '@/lib/plans';
import {
  SavedItemsClient,
  type SavedItemRecord,
  type GenerationRecord,
} from '@/components/studio/saved-items-client';
import { Bookmark } from 'lucide-react';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function SavedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?redirect=/studio/saved');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single();

  const plan = normalizePlanId(profile?.plan);
  const entitlements = getStudioEntitlements(plan);

  // Fetch saved items
  const { data: savedItems } = await supabase
    .from('studio_saved_items')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  // Fetch folders
  const { data: folders } = await supabase
    .from('studio_folders')
    .select('*')
    .eq('user_id', user.id)
    .order('name', { ascending: true });

  // Fetch recent generations
  const { data: generations } = await supabase
    .from('studio_generations')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(30);

  return (
    <div className="space-y-8">
      {/* 1. Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-tint border border-brand/30 text-brand-dark text-xs font-mono font-bold uppercase tracking-wider">
          <Bookmark className="size-3 text-brand" />
          Production Vault
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          Saved & History
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
          Access your favorite hooks, saved concepts, tonal caption variations, and past AI prompt logs.
        </p>
      </div>

      {/* 2. Client Workspace */}
      <SavedItemsClient
        savedItems={(savedItems as unknown as SavedItemRecord[]) || []}
        folders={folders || []}
        generations={(generations as unknown as GenerationRecord[]) || []}
        userPlan={plan}
        savedLimit={entitlements.maxSavedItems}
      />
    </div>
  );
}

