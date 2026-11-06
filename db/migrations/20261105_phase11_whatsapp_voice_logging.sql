-- ==============================================================================
-- PayTrail Database Migration: Phase 11 - WhatsApp Voice-Note Deal Logging
-- Includes creator verified phone link, opt-in consent, and interactive deal sessions.
-- ==============================================================================

-- 1. Creator WhatsApp Accounts Table
CREATE TABLE IF NOT EXISTS public.creator_whatsapp_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    phone TEXT NOT NULL UNIQUE,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verification_code_hash TEXT,
    code_expires_at TIMESTAMPTZ,
    consent_given_at TIMESTAMPTZ,
    is_opted_out BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_creator_whatsapp_accounts_phone ON public.creator_whatsapp_accounts(phone);
CREATE INDEX IF NOT EXISTS idx_creator_whatsapp_accounts_user_id ON public.creator_whatsapp_accounts(user_id);

CREATE TRIGGER set_creator_whatsapp_accounts_updated_at
    BEFORE UPDATE ON public.creator_whatsapp_accounts
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. WhatsApp Deal Confirmation Sessions Table
CREATE TABLE IF NOT EXISTS public.whatsapp_deal_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    phone TEXT NOT NULL,
    session_type TEXT NOT NULL DEFAULT 'voice_deal' CHECK (session_type IN ('voice_deal', 'text_deal')),
    extracted_data JSONB NOT NULL,
    transcript_snippet TEXT,
    status TEXT NOT NULL DEFAULT 'pending_confirmation' CHECK (status IN ('pending_confirmation', 'confirmed', 'cancelled', 'expired')),
    created_deal_id UUID REFERENCES public.deals(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + interval '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_deal_sessions_phone ON public.whatsapp_deal_sessions(phone);
CREATE INDEX IF NOT EXISTS idx_whatsapp_deal_sessions_user_id ON public.whatsapp_deal_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_deal_sessions_status ON public.whatsapp_deal_sessions(status);

-- 3. Row Level Security Policies
ALTER TABLE public.creator_whatsapp_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_deal_sessions ENABLE ROW LEVEL SECURITY;

-- Creator WhatsApp Accounts RLS
CREATE POLICY "Creators can manage their own WhatsApp account"
    ON public.creator_whatsapp_accounts FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role has full access to creator_whatsapp_accounts"
    ON public.creator_whatsapp_accounts FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

-- WhatsApp Deal Sessions RLS
CREATE POLICY "Creators can view their own WhatsApp deal sessions"
    ON public.whatsapp_deal_sessions FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Service role has full access to whatsapp_deal_sessions"
    ON public.whatsapp_deal_sessions FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);
