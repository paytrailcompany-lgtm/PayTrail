-- ==============================================================================
-- WHATSAPP NUMBER VERIFICATION & PROFILE LINKING (PHASE 15)
-- Safe cryptographic phone ownership verification via inbound WhatsApp message.
-- Decoupled from auth; cannot create sessions or log users in.
-- ==============================================================================

-- 1. Extend profiles with encrypted phone columns and consent timestamp
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS whatsapp_number_encrypted TEXT,
    ADD COLUMN IF NOT EXISTS whatsapp_number_hash TEXT,
    ADD COLUMN IF NOT EXISTS whatsapp_verified_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS whatsapp_consent_at TIMESTAMPTZ;

-- Unique index: Enforces that a verified WhatsApp number (keyed hash) can belong to only ONE account
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_whatsapp_number_hash
    ON public.profiles(whatsapp_number_hash)
    WHERE whatsapp_number_hash IS NOT NULL;

-- 2. Create whatsapp_verifications table for pending cryptographic verification attempts
CREATE TABLE IF NOT EXISTS public.whatsapp_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    number_hash TEXT NOT NULL,
    number_encrypted TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'expired', 'failed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes for performance & matching
CREATE INDEX IF NOT EXISTS idx_whatsapp_verifications_user_id ON public.whatsapp_verifications(user_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_verifications_number_hash ON public.whatsapp_verifications(number_hash);
CREATE INDEX IF NOT EXISTS idx_whatsapp_verifications_code_hash ON public.whatsapp_verifications(code_hash);
CREATE INDEX IF NOT EXISTS idx_whatsapp_verifications_status ON public.whatsapp_verifications(status);

-- 3. Row Level Security (RLS)
ALTER TABLE public.whatsapp_verifications ENABLE ROW LEVEL SECURITY;

-- Revoke all permissions from anon role completely
REVOKE ALL ON public.whatsapp_verifications FROM anon;

-- Revoke mutation rights from authenticated users (must use server actions / service role)
REVOKE INSERT, UPDATE, DELETE ON public.whatsapp_verifications FROM authenticated;

-- Revoke unrestricted SELECT and grant column-level SELECT on non-sensitive columns only
-- Codes, number_encrypted, and hashes are NEVER readable by clients
REVOKE SELECT ON public.whatsapp_verifications FROM authenticated;
GRANT SELECT (id, user_id, status, expires_at, attempts, created_at) ON public.whatsapp_verifications TO authenticated;

-- Users can view only their own verification status rows
DROP POLICY IF EXISTS "Users can view their own whatsapp verification status" ON public.whatsapp_verifications;
CREATE POLICY "Users can view their own whatsapp verification status"
    ON public.whatsapp_verifications FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- Service role has full access to manage verifications
DROP POLICY IF EXISTS "Service role full access to whatsapp_verifications" ON public.whatsapp_verifications;
CREATE POLICY "Service role full access to whatsapp_verifications"
    ON public.whatsapp_verifications FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);
