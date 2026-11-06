-- ==============================================================================
-- PayTrail Security Hardening Migration - Phase 3: Admin Settings, Kill Switches & Alert Ledger
-- Provides persistent system configuration, emergency kill switches, and security event logging.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ADMIN SETTINGS & PLATFORM KILL SWITCHES TABLE (SINGLETON)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_settings (
    is_singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (is_singleton = TRUE),
    whatsapp_kill_switch BOOLEAN NOT NULL DEFAULT FALSE,
    reminders_kill_switch BOOLEAN NOT NULL DEFAULT FALSE,
    maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
    announcement_banner JSONB DEFAULT NULL,
    feature_flags JSONB NOT NULL DEFAULT '{"invoice_generator": true, "tds_calculator": true, "late_fee_calculator": true}'::jsonb,
    updated_by UUID REFERENCES auth.users(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Seed single row if not exists
INSERT INTO public.admin_settings (is_singleton)
VALUES (TRUE)
ON CONFLICT (is_singleton) DO NOTHING;

-- Automatic updated_at trigger
DROP TRIGGER IF EXISTS set_admin_settings_updated_at ON public.admin_settings;
CREATE TRIGGER set_admin_settings_updated_at
    BEFORE UPDATE ON public.admin_settings
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- RLS on admin_settings
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read admin settings" ON public.admin_settings;
CREATE POLICY "Authenticated users can read admin settings"
    ON public.admin_settings FOR SELECT
    TO authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "Only verified owner can update admin settings" ON public.admin_settings;
CREATE POLICY "Only verified owner can update admin settings"
    ON public.admin_settings FOR UPDATE
    TO authenticated
    USING (public.is_owner() = TRUE)
    WITH CHECK (public.is_owner() = TRUE);

-- ------------------------------------------------------------------------------
-- 2. ADMIN BLOCKED ATTEMPTS & SCANNING LEDGER
-- Records unauthorized scans and blocked non-owner requests for security audits.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_blocked_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address TEXT NOT NULL,
    attempt_type TEXT NOT NULL DEFAULT 'unauthorized_route',
    path TEXT NOT NULL,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_admin_blocked_attempts_created ON public.admin_blocked_attempts(created_at);
CREATE INDEX IF NOT EXISTS idx_admin_blocked_attempts_ip ON public.admin_blocked_attempts(ip_address, created_at);

ALTER TABLE public.admin_blocked_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only verified owner can read blocked attempts" ON public.admin_blocked_attempts;
CREATE POLICY "Only verified owner can read blocked attempts"
    ON public.admin_blocked_attempts FOR SELECT
    TO authenticated
    USING (public.is_owner() = TRUE);

DROP POLICY IF EXISTS "Service role can insert blocked attempts" ON public.admin_blocked_attempts;
CREATE POLICY "Service role can insert blocked attempts"
    ON public.admin_blocked_attempts FOR INSERT
    TO authenticated
    WITH CHECK (TRUE);
