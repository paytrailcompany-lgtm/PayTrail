-- ==============================================================================
-- PayTrail Security Hardening Migration - Phase 4: Content Manager & Moderation
-- Enables owner content management (guides & hooks) in database, support inquiries,
-- and public creator page moderation.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. VIRAL STUDIO GUIDES TABLE
-- Migrates guides from TypeScript constants to database for dynamic owner publishing.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.studio_guides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    topic TEXT NOT NULL DEFAULT 'hooks',
    summary TEXT NOT NULL,
    body TEXT NOT NULL,
    read_time_mins INTEGER NOT NULL DEFAULT 5,
    tier_required TEXT NOT NULL DEFAULT 'free' CHECK (tier_required IN ('free', 'basic', 'pro')),
    sort_order INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_guides_slug ON public.studio_guides(slug);
CREATE INDEX IF NOT EXISTS idx_studio_guides_status ON public.studio_guides(status);
CREATE INDEX IF NOT EXISTS idx_studio_guides_topic ON public.studio_guides(topic);

DROP TRIGGER IF EXISTS set_studio_guides_updated_at ON public.studio_guides;
CREATE TRIGGER set_studio_guides_updated_at
    BEFORE UPDATE ON public.studio_guides
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.studio_guides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read published guides" ON public.studio_guides;
CREATE POLICY "Anyone can read published guides"
    ON public.studio_guides FOR SELECT
    TO authenticated
    USING (status = 'published' OR public.is_owner() = TRUE);

DROP POLICY IF EXISTS "Only owner can mutate guides" ON public.studio_guides;
CREATE POLICY "Only owner can mutate guides"
    ON public.studio_guides FOR ALL
    TO authenticated
    USING (public.is_owner() = TRUE)
    WITH CHECK (public.is_owner() = TRUE);

-- ------------------------------------------------------------------------------
-- 2. VIRAL STUDIO HOOKS TABLE
-- Migrates hook templates from TypeScript constants to database for dynamic owner publishing.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.studio_hooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hook_key TEXT UNIQUE,
    text TEXT NOT NULL,
    is_template BOOLEAN NOT NULL DEFAULT FALSE,
    niche TEXT NOT NULL DEFAULT 'general' CHECK (niche IN ('tech', 'finance', 'lifestyle', 'career', 'fitness', 'general')),
    platform TEXT NOT NULL DEFAULT 'all' CHECK (platform IN ('reels', 'shorts', 'youtube', 'x', 'all')),
    goal TEXT NOT NULL DEFAULT 'views' CHECK (goal IN ('views', 'followers', 'sales', 'engagement')),
    style TEXT NOT NULL DEFAULT 'bold_claim' CHECK (style IN ('question', 'bold_claim', 'story', 'curiosity_gap', 'contrarian')),
    tier_required TEXT NOT NULL DEFAULT 'free' CHECK (tier_required IN ('free', 'basic', 'pro')),
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_hooks_status ON public.studio_hooks(status);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_niche ON public.studio_hooks(niche);

DROP TRIGGER IF EXISTS set_studio_hooks_updated_at ON public.studio_hooks;
CREATE TRIGGER set_studio_hooks_updated_at
    BEFORE UPDATE ON public.studio_hooks
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.studio_hooks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read published hooks" ON public.studio_hooks;
CREATE POLICY "Anyone can read published hooks"
    ON public.studio_hooks FOR SELECT
    TO authenticated
    USING (status = 'published' OR public.is_owner() = TRUE);

DROP POLICY IF EXISTS "Only owner can mutate hooks" ON public.studio_hooks;
CREATE POLICY "Only owner can mutate hooks"
    ON public.studio_hooks FOR ALL
    TO authenticated
    USING (public.is_owner() = TRUE)
    WITH CHECK (public.is_owner() = TRUE);

-- ------------------------------------------------------------------------------
-- 3. SUPPORT INQUIRIES INBOX TABLE
-- Read-only customer inquiries with owner email reply dispatch.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'replied', 'closed')),
    reply_notes TEXT,
    replied_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_support_inquiries_status ON public.support_inquiries(status);
CREATE INDEX IF NOT EXISTS idx_support_inquiries_email ON public.support_inquiries(email);

ALTER TABLE public.support_inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owner can manage all support inquiries" ON public.support_inquiries;
CREATE POLICY "Owner can manage all support inquiries"
    ON public.support_inquiries FOR ALL
    TO authenticated
    USING (public.is_owner() = TRUE)
    WITH CHECK (public.is_owner() = TRUE);

DROP POLICY IF EXISTS "Creators can insert own support inquiries" ON public.support_inquiries;
CREATE POLICY "Creators can insert own support inquiries"
    ON public.support_inquiries FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- ------------------------------------------------------------------------------
-- 4. PROFILE & LINK PAGE MODERATION COLUMNS
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS is_frozen BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS frozen_reason TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS frozen_at TIMESTAMPTZ DEFAULT NULL;

ALTER TABLE public.creator_link_pages
ADD COLUMN IF NOT EXISTS moderation_flagged BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS moderation_reason TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ DEFAULT NULL;
