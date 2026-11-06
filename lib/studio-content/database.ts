import { createClient } from '@/lib/supabase/server';
import { VIRAL_GUIDES, type StudioGuide } from './guides';
import { HOOK_LIBRARY, type StudioHook } from './hooks';

/**
 * Fetches published Viral Studio guides from Supabase database.
 * Falls back to TypeScript constants if database is unseeded.
 */
export async function getPublishedGuides(topic?: string): Promise<StudioGuide[]> {
  try {
    const supabase = await createClient();
    let query = supabase
      .from('studio_guides')
      .select('*')
      .eq('status', 'published')
      .order('sort_order', { ascending: true });

    if (topic && topic !== 'all') {
      query = query.eq('topic', topic);
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) {
      return topic && topic !== 'all'
        ? VIRAL_GUIDES.filter((g) => g.topic === topic)
        : VIRAL_GUIDES;
    }

    return data.map((d) => ({
      slug: d.slug,
      title: d.title,
      topic: d.topic as StudioGuide['topic'],
      summary: d.summary,
      body: d.body,
      readTimeMins: d.read_time_mins,
      tierRequired: d.tier_required,
      sortOrder: d.sort_order,
    }));
  } catch {
    return topic && topic !== 'all'
      ? VIRAL_GUIDES.filter((g) => g.topic === topic)
      : VIRAL_GUIDES;
  }
}

/**
 * Fetches a single published guide by slug from database.
 */
export async function getGuideBySlug(slug: string): Promise<StudioGuide | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('studio_guides')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (error || !data) {
      return VIRAL_GUIDES.find((g) => g.slug === slug) || null;
    }

    return {
      slug: data.slug,
      title: data.title,
      topic: data.topic as StudioGuide['topic'],
      summary: data.summary,
      body: data.body,
      readTimeMins: data.read_time_mins,
      tierRequired: data.tier_required,
      sortOrder: data.sort_order,
    };
  } catch {
    return VIRAL_GUIDES.find((g) => g.slug === slug) || null;
  }
}

/**
 * Fetches published hook library items from database.
 */
export async function getPublishedHooks(): Promise<StudioHook[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('studio_hooks')
      .select('*')
      .eq('status', 'published')
      .order('created_at', { ascending: false });

    if (error || !data || data.length === 0) {
      return HOOK_LIBRARY;
    }

    return data.map((h) => ({
      id: h.id,
      text: h.text,
      isTemplate: h.is_template,
      niche: h.niche as StudioHook['niche'],
      platform: h.platform as StudioHook['platform'],
      goal: h.goal as StudioHook['goal'],
      style: h.style as StudioHook['style'],
      tierRequired: h.tier_required,
    }));
  } catch {
    return HOOK_LIBRARY;
  }
}
