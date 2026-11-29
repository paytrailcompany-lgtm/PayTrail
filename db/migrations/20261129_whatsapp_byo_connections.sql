-- ==============================================================================
-- PayTrail Database Migration: BYO-WABA Connections & Segregated Secret Storage
-- Date: 2026-11-29
--
-- Security Guarantees:
-- 1. Dual-table isolation: Public connection metadata is separated from encrypted secrets.
-- 2. Zero Client Role Access to Secrets: authenticated and anon roles have NO grants
--    and NO RLS policies on whatsapp_connection_secrets. Only service_role can access it.
-- 3. Uniqueness Constraints:
--    - phone_number_id is globally unique platform-wide (prevents account collisions).
--    - Partial unique index ensures at most ONE active connection per user.
-- 4. Audit & Consent Tracking: Stores consent timestamp and version for contact permissions.
-- ==============================================================================

-- 1. Public Metadata Table (Non-Secret Connection Status)
CREATE TABLE IF NOT EXISTS public.whatsapp_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (
        status IN ('draft', 'connected', 'error', 'revoked', 'disconnected')
    ),
    phone_number_id TEXT NOT NULL,
    waba_id TEXT NOT NULL,
    app_id TEXT,
    display_phone_number TEXT NOT NULL DEFAULT '',
    verified_name TEXT,
    quality_rating TEXT DEFAULT 'GREEN' CHECK (
        quality_rating IN ('GREEN', 'YELLOW', 'RED', 'UNKNOWN')
    ),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    last_webhook_at TIMESTAMPTZ,
    last_error TEXT,
    consent_acknowledged_at TIMESTAMPTZ,
    consent_notice_version TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_whatsapp_connections_phone_number_id UNIQUE (phone_number_id)
);

-- Index for fast user connection lookups
CREATE INDEX IF NOT EXISTS idx_whatsapp_connections_user_id 
    ON public.whatsapp_connections (user_id);

-- Enforce at most ONE active (non-disconnected) connection per user
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_whatsapp_connection_per_user 
    ON public.whatsapp_connections (user_id) 
    WHERE status != 'disconnected';

-- Trigger for updated_at
CREATE TRIGGER set_whatsapp_connections_updated_at
    BEFORE UPDATE ON public.whatsapp_connections
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable Row Level Security
ALTER TABLE public.whatsapp_connections ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Authenticated users can view ONLY their own connection metadata
CREATE POLICY "Users can view own whatsapp connection"
    ON public.whatsapp_connections FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- RLS Policy: Service role has full access (insert/update/delete/select)
CREATE POLICY "Service role full access on whatsapp_connections"
    ON public.whatsapp_connections FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Revoke write privileges on metadata table from authenticated and anon
REVOKE INSERT, UPDATE, DELETE ON TABLE public.whatsapp_connections FROM authenticated, anon, public;


-- 2. Segregated Secrets Table (Server-Only Access)
CREATE TABLE IF NOT EXISTS public.whatsapp_connection_secrets (
    connection_id UUID PRIMARY KEY REFERENCES public.whatsapp_connections(id) ON DELETE CASCADE,
    encrypted_access_token TEXT NOT NULL,
    token_key_version TEXT NOT NULL DEFAULT 'v1',
    token_last4 TEXT NOT NULL,
    encrypted_app_secret TEXT,
    app_secret_key_version TEXT DEFAULT 'v1',
    app_secret_last4 TEXT,
    webhook_verify_token TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Trigger for updated_at
CREATE TRIGGER set_whatsapp_connection_secrets_updated_at
    BEFORE UPDATE ON public.whatsapp_connection_secrets
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable Row Level Security on secrets
ALTER TABLE public.whatsapp_connection_secrets ENABLE ROW LEVEL SECURITY;

-- Explicitly REVOKE ALL privileges from public, anon, and authenticated roles
REVOKE ALL ON TABLE public.whatsapp_connection_secrets FROM anon, authenticated, public;

-- Grant access ONLY to service_role (server backend)
GRANT ALL ON TABLE public.whatsapp_connection_secrets TO service_role;

-- RLS Policy: Service role only (No policies exist for authenticated or anon)
CREATE POLICY "Service role only access on whatsapp_connection_secrets"
    ON public.whatsapp_connection_secrets FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- 3. Extend whatsapp_reminder_logs with connection_id and cost_type
ALTER TABLE public.whatsapp_reminder_logs
    ADD COLUMN IF NOT EXISTS connection_id UUID REFERENCES public.whatsapp_connections(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS cost_type TEXT NOT NULL DEFAULT 'creator_direct' CHECK (cost_type IN ('creator_direct', 'platform'));

CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_connection_id 
    ON public.whatsapp_reminder_logs (connection_id);
