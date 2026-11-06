-- ==============================================================================
-- PayTrail Database Migration: Phase 10 - "Get Paid" Public Link Pages
-- Includes creator public link pages, rate card, UPI display toggle,
-- abuse reporting, and atomic view count increments.
-- ==============================================================================

-- 1. Creator Link Pages Table
CREATE TABLE IF NOT EXISTS public.creator_link_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    handle TEXT NOT NULL UNIQUE,
    is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    display_name TEXT NOT NULL,
    bio TEXT,
    avatar_url TEXT,
    upi_id TEXT,
    show_upi BOOLEAN NOT NULL DEFAULT TRUE,
    rate_card JSONB NOT NULL DEFAULT '[]'::jsonb,
    noindex BOOLEAN NOT NULL DEFAULT FALSE,
    hide_branding BOOLEAN NOT NULL DEFAULT FALSE,
    view_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_creator_link_pages_handle ON public.creator_link_pages(handle);
CREATE INDEX IF NOT EXISTS idx_creator_link_pages_user_id ON public.creator_link_pages(user_id);
CREATE INDEX IF NOT EXISTS idx_creator_link_pages_enabled ON public.creator_link_pages(is_enabled);

-- Trigger to handle updated_at
CREATE TRIGGER set_creator_link_pages_updated_at
    BEFORE UPDATE ON public.creator_link_pages
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. Link Page Abuse Reports Table
CREATE TABLE IF NOT EXISTS public.link_page_abuse_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    handle TEXT NOT NULL,
    reason TEXT NOT NULL,
    details TEXT,
    reporter_ip_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_link_page_abuse_reports_handle ON public.link_page_abuse_reports(handle);

-- 3. Atomic View Count Increment RPC Function
CREATE OR REPLACE FUNCTION public.increment_link_page_views(p_handle TEXT)
RETURNS VOID AS $$
BEGIN
    UPDATE public.creator_link_pages
    SET view_count = view_count + 1
    WHERE handle = lower(trim(p_handle)) AND is_enabled = TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Row Level Security Policies
ALTER TABLE public.creator_link_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.link_page_abuse_reports ENABLE ROW LEVEL SECURITY;

-- Creator Link Pages Policies
-- Public (anonymous or authenticated) can view ONLY enabled pages
CREATE POLICY "Public can view active creator link pages"
    ON public.creator_link_pages FOR SELECT
    USING (is_enabled = TRUE);

-- Creators can read, insert, update, or delete their own link page
CREATE POLICY "Users can manage own link page"
    ON public.creator_link_pages FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Abuse Reports Policies
-- Anyone (including anonymous visitors) can insert an abuse report
CREATE POLICY "Anyone can submit abuse reports"
    ON public.link_page_abuse_reports FOR INSERT
    WITH CHECK (TRUE);

-- Prevent general users from reading abuse reports
CREATE POLICY "Service role can view abuse reports"
    ON public.link_page_abuse_reports FOR SELECT
    TO service_role
    USING (TRUE);
