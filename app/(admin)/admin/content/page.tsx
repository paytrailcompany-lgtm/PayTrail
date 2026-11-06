import React from 'react';
import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import { ContentManagerView, type GuideRecord, type HookRecord } from '@/components/admin/content-manager-view';
import { VIRAL_GUIDES } from '@/lib/studio-content/guides';
import { HOOK_LIBRARY } from '@/lib/studio-content/hooks';

export const dynamic = 'force-dynamic';

export default async function AdminContentPage() {
  await getVerifiedAdminContext();
  const supabase = createServiceClient();

  // 1. Fetch DB Guides
  const { data: dbGuides } = await supabase
    .from('studio_guides')
    .select('*')
    .order('sort_order', { ascending: true });

  let guides: GuideRecord[] = [];
  if (dbGuides && dbGuides.length > 0) {
    guides = dbGuides as unknown as GuideRecord[];
  } else {
    // Fallback to static guides for initial view/editing
    guides = VIRAL_GUIDES.map((g, idx) => ({
      id: '',
      slug: g.slug,
      title: g.title,
      topic: g.topic,
      summary: g.summary,
      body: g.body,
      read_time_mins: g.readTimeMins,
      tier_required: g.tierRequired,
      status: 'published' as const,
      sort_order: g.sortOrder || idx + 1,
    }));
  }

  // 2. Fetch DB Hooks
  const { data: dbHooks } = await supabase
    .from('studio_hooks')
    .select('*')
    .order('created_at', { ascending: false });

  let hooks: HookRecord[] = [];
  if (dbHooks && dbHooks.length > 0) {
    hooks = dbHooks as unknown as HookRecord[];
  } else {
    // Fallback to static hook library
    hooks = HOOK_LIBRARY.map((h) => ({
      id: h.id,
      text: h.text,
      is_template: h.isTemplate,
      niche: h.niche,
      platform: h.platform,
      goal: h.goal,
      style: h.style,
      tier_required: h.tierRequired,
      status: 'published' as const,
    }));
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Content Manager</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Publish, edit, and organize Viral Studio guides and hook templates directly in PostgreSQL. Customer app synchronizes in real time.
        </p>
      </div>

      <ContentManagerView initialGuides={guides} initialHooks={hooks} />
    </div>
  );
}
