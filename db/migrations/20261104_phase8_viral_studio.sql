-- ==============================================================================
-- PayTrail Database Migration: Phase 8 - Viral Studio
-- Includes Viral Guides, Hook Library, Folders, Saved Items, AI Generations,
-- Monthly Usage Quotas & Concurrency-Safe Atomic Increments.
-- ==============================================================================

-- 1. Profiles Plan Constraint Update
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plan_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_plan_check 
    CHECK (plan IN ('free', 'basic', 'pro', 'intermediate'));

UPDATE public.profiles SET plan = 'pro' WHERE plan = 'intermediate';

-- 2. Studio Guides Table
CREATE TABLE IF NOT EXISTS public.studio_guides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    topic TEXT NOT NULL,
    summary TEXT NOT NULL,
    body TEXT NOT NULL,
    read_time_mins INT NOT NULL DEFAULT 4,
    tier_required TEXT NOT NULL DEFAULT 'basic' CHECK (tier_required IN ('free', 'basic', 'pro')),
    sort_order INT NOT NULL DEFAULT 0,
    published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_guides_slug ON public.studio_guides(slug);
CREATE INDEX IF NOT EXISTS idx_studio_guides_topic ON public.studio_guides(topic);
CREATE INDEX IF NOT EXISTS idx_studio_guides_tier ON public.studio_guides(tier_required);
CREATE INDEX IF NOT EXISTS idx_studio_guides_fts ON public.studio_guides 
    USING gin(to_tsvector('english', title || ' ' || summary));

-- 3. Studio Hooks Table
CREATE TABLE IF NOT EXISTS public.studio_hooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    text TEXT NOT NULL,
    is_template BOOLEAN NOT NULL DEFAULT false,
    niche TEXT NOT NULL,
    platform TEXT NOT NULL,
    goal TEXT NOT NULL,
    style TEXT NOT NULL,
    tier_required TEXT NOT NULL DEFAULT 'basic' CHECK (tier_required IN ('free', 'basic', 'pro')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_hooks_niche ON public.studio_hooks(niche);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_platform ON public.studio_hooks(platform);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_goal ON public.studio_hooks(goal);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_style ON public.studio_hooks(style);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_tier ON public.studio_hooks(tier_required);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_fts ON public.studio_hooks 
    USING gin(to_tsvector('english', text));

-- 4. Studio Folders Table (User Owned)
CREATE TABLE IF NOT EXISTS public.studio_folders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE(user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_studio_folders_user ON public.studio_folders(user_id);

-- 5. Studio Saved Items Table (User Owned)
CREATE TABLE IF NOT EXISTS public.studio_saved_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('hook', 'idea', 'caption', 'hashtag')),
    title TEXT NOT NULL DEFAULT '',
    content JSONB NOT NULL,
    folder_id UUID REFERENCES public.studio_folders(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_saved_user ON public.studio_saved_items(user_id);
CREATE INDEX IF NOT EXISTS idx_studio_saved_type ON public.studio_saved_items(type);
CREATE INDEX IF NOT EXISTS idx_studio_saved_folder ON public.studio_saved_items(folder_id);

-- 6. Studio AI Generation Logs & Audit
CREATE TABLE IF NOT EXISTS public.studio_generations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    tool TEXT NOT NULL CHECK (tool IN ('ideas', 'captions', 'hashtags')),
    input JSONB NOT NULL,
    output JSONB NOT NULL,
    prompt_tokens INT DEFAULT 0,
    completion_tokens INT DEFAULT 0,
    estimated_cost_inr NUMERIC(10, 4) DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_generations_user ON public.studio_generations(user_id);
CREATE INDEX IF NOT EXISTS idx_studio_generations_tool ON public.studio_generations(tool);

-- 7. Monthly Usage Counters (Atomic Tracking)
CREATE TABLE IF NOT EXISTS public.studio_usage_counters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    feature TEXT NOT NULL CHECK (feature IN ('captions', 'hashtags', 'ideas')),
    period_start DATE NOT NULL,
    count INT NOT NULL DEFAULT 0,
    UNIQUE(user_id, feature, period_start)
);

CREATE INDEX IF NOT EXISTS idx_studio_usage_lookup ON public.studio_usage_counters(user_id, feature, period_start);

-- 8. Concurrency-Safe Atomic Quota Increment RPC
CREATE OR REPLACE FUNCTION public.increment_studio_usage(
    p_user_id UUID,
    p_feature TEXT,
    p_period_start DATE,
    p_max_allowed INT
) RETURNS JSONB AS $$
DECLARE
    v_current INT;
    v_new INT;
BEGIN
    SELECT count INTO v_current
    FROM public.studio_usage_counters
    WHERE user_id = p_user_id AND feature = p_feature AND period_start = p_period_start
    FOR UPDATE;

    IF v_current IS NULL THEN
        INSERT INTO public.studio_usage_counters (user_id, feature, period_start, count)
        VALUES (p_user_id, p_feature, p_period_start, 1);
        RETURN jsonb_build_object('success', true, 'remaining', p_max_allowed - 1, 'used', 1);
    ELSIF v_current >= p_max_allowed THEN
        RETURN jsonb_build_object('success', false, 'remaining', 0, 'used', v_current);
    ELSE
        UPDATE public.studio_usage_counters
        SET count = count + 1
        WHERE user_id = p_user_id AND feature = p_feature AND period_start = p_period_start
        RETURNING count INTO v_new;
        RETURN jsonb_build_object('success', true, 'remaining', p_max_allowed - v_new, 'used', v_new);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Row-Level Security Enablement
ALTER TABLE public.studio_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_hooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_saved_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_usage_counters ENABLE ROW LEVEL SECURITY;

-- 10. RLS Policies
DROP POLICY IF EXISTS "studio_guides_read" ON public.studio_guides;
CREATE POLICY "studio_guides_read" ON public.studio_guides
    FOR SELECT TO authenticated USING (published = true);

DROP POLICY IF EXISTS "studio_hooks_read" ON public.studio_hooks;
CREATE POLICY "studio_hooks_read" ON public.studio_hooks
    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "studio_folders_user_isolation" ON public.studio_folders;
CREATE POLICY "studio_folders_user_isolation" ON public.studio_folders
    FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "studio_saved_items_user_isolation" ON public.studio_saved_items;
CREATE POLICY "studio_saved_items_user_isolation" ON public.studio_saved_items
    FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "studio_generations_user_isolation" ON public.studio_generations;
CREATE POLICY "studio_generations_user_isolation" ON public.studio_generations
    FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "studio_usage_counters_user_isolation" ON public.studio_usage_counters;
CREATE POLICY "studio_usage_counters_user_isolation" ON public.studio_usage_counters
    FOR SELECT TO authenticated USING (user_id = auth.uid());

