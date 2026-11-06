-- ==============================================================================
-- PayTrail Security Hardening Migration - Phase 1: Single-Owner Identity & Audit Guard
-- Enforces an immutable single-owner model (exactly one admin: the platform owner).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SINGLE-OWNER IDENTITY TABLE (SINGLETON DESIGN)
-- is_singleton is the primary key strictly constrained to TRUE.
-- This mathematically and structurally guarantees that at most 1 row can exist.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.owner_identity (
    is_singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (is_singleton = TRUE),
    owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ------------------------------------------------------------------------------
-- 2. PRIVILEGE REVOCATION
-- Revoke all direct privileges on owner_identity from anon, authenticated, service_role, and PUBLIC.
-- It can ONLY be provisioned or modified directly in the Supabase SQL Editor by the database owner (postgres).
-- ------------------------------------------------------------------------------
REVOKE ALL ON TABLE public.owner_identity FROM anon, authenticated, service_role, PUBLIC;

-- ------------------------------------------------------------------------------
-- 3. AUTHORITATIVE is_owner() FUNCTION
-- Defined with SECURITY DEFINER and a fixed search_path to prevent search-path hijacking.
-- Runs with the privileges of the database owner (postgres), reading owner_identity
-- while caller has NO direct access.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_owner_id UUID;
BEGIN
    SELECT owner_user_id INTO v_owner_id
    FROM public.owner_identity
    WHERE is_singleton = TRUE;

    IF v_owner_id IS NULL THEN
        RETURN FALSE;
    END IF;

    RETURN auth.uid() = v_owner_id;
END;
$$;

-- Grant EXECUTE on is_owner() to authenticated users so they can verify status via RPC
REVOKE ALL ON FUNCTION public.is_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;

-- Automatic updated_at trigger
DROP TRIGGER IF EXISTS set_owner_identity_updated_at ON public.owner_identity;
CREATE TRIGGER set_owner_identity_updated_at
    BEFORE UPDATE ON public.owner_identity
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 4. AUDIT LOG IMMUTABILITY & CONTROLLED ANONYMIZATION
-- Ensure audit_log is strictly append-only. UPDATE and DELETE are prohibited
-- unless executed through the controlled anonymize_audit_log_user function.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
    IF (current_setting('app.allow_audit_anonymize', true) = 'on') THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Audit log entries are immutable and append-only. Modification or deletion is strictly prohibited.';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_prevent_audit_log_mutation ON public.audit_log;
CREATE TRIGGER trg_prevent_audit_log_mutation
    BEFORE UPDATE OR DELETE ON public.audit_log
    FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- Controlled anonymization function for deleted creators (DPDP Act compliance)
CREATE OR REPLACE FUNCTION public.anonymize_audit_log_user(target_user_id UUID)
RETURNS VOID AS $$
BEGIN
    -- Set session flag permitting controlled anonymization
    PERFORM set_config('app.allow_audit_anonymize', 'on', true);

    UPDATE public.audit_log
    SET
        user_id = NULL,
        entity_id = CASE WHEN entity_id = target_user_id::text THEN '[REDACTED_USER_ID]' ELSE entity_id END,
        ip_address = '0.0.0.0',
        user_agent = '[REDACTED]',
        metadata = jsonb_build_object('anonymized', true, 'anonymized_at', now())
    WHERE user_id = target_user_id;

    -- Reset session flag
    PERFORM set_config('app.allow_audit_anonymize', 'off', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.anonymize_audit_log_user(UUID) FROM PUBLIC, anon, authenticated;
-- Only the database owner or service_role in account deletion flow can invoke this function.

-- ------------------------------------------------------------------------------
-- ONE-TIME PROVISIONING INSTRUCTIONS FOR THE OWNER:
-- ------------------------------------------------------------------------------
-- 1. Find your Supabase user UUID:
--    Go to Supabase Dashboard -> Authentication -> Users -> Copy your User UID.
-- 2. Open Supabase SQL Editor and run:
--    INSERT INTO public.owner_identity (is_singleton, owner_user_id)
--    VALUES (TRUE, 'YOUR_SUPABASE_USER_UUID_HERE')
--    ON CONFLICT (is_singleton) DO UPDATE
--    SET owner_user_id = EXCLUDED.owner_user_id, updated_at = now();
-- 3. In your server environment (.env.local and production secrets), set:
--    OWNER_USER_ID="YOUR_SUPABASE_USER_UUID_HERE"
