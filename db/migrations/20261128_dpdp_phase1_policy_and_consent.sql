-- ==============================================================================
-- PayTrail DPDP Act 2023 & Rules 2025: Phase 1 Migration
-- Policy Versioning, Immutable Consent Records, and 18+ Age Gating
-- Date: 2026-11-28
-- Target Status: Designed to Support DPDP Act, 2023 Compliance
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. POLICY VERSIONS TABLE (Section 5 Notice Management & Versioning)
-- Tracks immutable cryptographic versions of Privacy Notice and Terms of Service
-- in English and Eighth Schedule languages (Hindi, Hinglish, etc.)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.policy_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT NOT NULL CHECK (type IN ('privacy_notice', 'terms')),
    version TEXT NOT NULL,
    effective_date TIMESTAMPTZ NOT NULL DEFAULT now(),
    language TEXT NOT NULL DEFAULT 'en',
    title TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(type, version, language)
);

CREATE INDEX IF NOT EXISTS idx_policy_versions_lookup
    ON public.policy_versions(type, version, language);

ALTER TABLE public.policy_versions ENABLE ROW LEVEL SECURITY;

-- Policy versions are public documents readable by anyone (anonymous or authenticated)
DROP POLICY IF EXISTS policy_versions_public_read ON public.policy_versions;
CREATE POLICY policy_versions_public_read
    ON public.policy_versions
    FOR SELECT
    USING (true);

-- ------------------------------------------------------------------------------
-- 2. USER POLICY ACCEPTANCES TABLE (Records which version each user accepted)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_policy_acceptances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    policy_version_id UUID NOT NULL REFERENCES public.policy_versions(id) ON DELETE RESTRICT,
    policy_type TEXT NOT NULL CHECK (policy_type IN ('privacy_notice', 'terms')),
    version TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'en',
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ip_hash TEXT, -- Cryptographically salted HMAC-SHA256 (Never raw IP)
    user_agent TEXT,
    UNIQUE(user_id, policy_type, version)
);

CREATE INDEX IF NOT EXISTS idx_user_policy_acceptances_user
    ON public.user_policy_acceptances(user_id, policy_type);

ALTER TABLE public.user_policy_acceptances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_policy_acceptances_user_read ON public.user_policy_acceptances;
CREATE POLICY user_policy_acceptances_user_read
    ON public.user_policy_acceptances
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS user_policy_acceptances_user_insert ON public.user_policy_acceptances;
CREATE POLICY user_policy_acceptances_user_insert
    ON public.user_policy_acceptances
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 3. CONSENT RECORDS TABLE (Section 6 Append-Only Consent & Withdrawal Ledger)
-- Immutable ledger recording granular purposes, status (granted/withdrawn), and timestamps
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.consent_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL CHECK (purpose IN (
        'core_service',
        'marketing_emails',
        'whatsapp_notifications',
        'analytics',
        'ai_feature_processing'
    )),
    status TEXT NOT NULL CHECK (status IN ('granted', 'withdrawn')),
    notice_version TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    channel TEXT NOT NULL DEFAULT 'web' CHECK (channel IN (
        'web',
        'mobile_web',
        'api',
        'privacy_center',
        'signup',
        'onboarding'
    )),
    ip_hash TEXT, -- Salted HMAC-SHA256 hash for fraud/abuse defense (Never raw IP)
    user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_consent_records_user_timeline
    ON public.consent_records(user_id, purpose, timestamp DESC);

ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;

-- Users may only view their own consent audit entries
DROP POLICY IF EXISTS consent_records_user_read ON public.consent_records;
CREATE POLICY consent_records_user_read
    ON public.consent_records
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- Users may append new consent decisions (granted or withdrawn)
DROP POLICY IF EXISTS consent_records_user_insert ON public.consent_records;
CREATE POLICY consent_records_user_insert
    ON public.consent_records
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- IMPORTANT: No UPDATE or DELETE policies are granted. Consent records are append-only.

-- ------------------------------------------------------------------------------
-- 4. PROFILES TABLE ENHANCEMENTS (Age Gating & Policy State)
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS is_adult_confirmed BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS accepted_privacy_version TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS accepted_terms_version TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS last_reconsent_at TIMESTAMPTZ DEFAULT NULL;

-- ------------------------------------------------------------------------------
-- 5. INITIAL POLICY SEED DATA
-- ------------------------------------------------------------------------------
INSERT INTO public.policy_versions (type, version, language, title, content_hash, summary)
VALUES
    (
        'privacy_notice',
        '1.0.0',
        'en',
        'PayTrail Comprehensive Privacy Notice (English)',
        'hash_pn_en_1.0.0',
        '{"data_collected": ["Identity", "Statutory Tax", "Bank/UPI", "Deal Records"], "purposes": ["Invoicing", "Reminders", "Tax Compliance"], "rights": ["Access", "Correction", "Erasure", "Nomination", "Grievance"]}'::jsonb
    ),
    (
        'privacy_notice',
        '1.0.0',
        'hi',
        'PayTrail गोपनीयता सूचना (Hindi - Needs Legal Review)',
        'hash_pn_hi_1.0.0',
        '{"data_collected": ["पहचान", "कर विवरण", "बैंक/UPI", "डील रिकॉर्ड"], "purposes": ["इनवॉइसिंग", "रिमाइंडर", "टैक्स अनुपालन"], "rights": ["पहुंच", "सुधार", "हटाना", "नामांकन", "शिकायत निवारण"]}'::jsonb
    ),
    (
        'privacy_notice',
        '1.0.0',
        'hinglish',
        'PayTrail Privacy Notice (Hinglish - Needs Legal Review)',
        'hash_pn_hinglish_1.0.0',
        '{"data_collected": ["Identity", "PAN/GSTIN Tax Details", "Bank/UPI Details", "Deal Records"], "purposes": ["Invoice Banana", "Milestone Reminders Bhejna", "Tax Compliance"], "rights": ["Data Dekhna", "Correct Karna", "Delete Karna", "Nominee Chunna", "Grievance Redressal"]}'::jsonb
    ),
    (
        'terms',
        '1.0.0',
        'en',
        'PayTrail Terms & Conditions (English)',
        'hash_terms_en_1.0.0',
        '{"contract": "B2B Creator Invoicing & Payment Reminders", "age_limit": "18+", "brand_warranty": "Creator warrants authority to share brand contact details"}'::jsonb
    ),
    (
        'terms',
        '1.0.0',
        'hi',
        'PayTrail नियम एवं शर्तें (Hindi - Needs Legal Review)',
        'hash_terms_hi_1.0.0',
        '{"contract": "क्रिएटर इनवॉइसिंग और भुगतान रिमाइंडर", "age_limit": "18 वर्ष या उससे अधिक", "brand_warranty": "क्रिएटर ब्रांड संपर्क विवरण साझा करने के अधिकार की पुष्टि करता है"}'::jsonb
    ),
    (
        'terms',
        '1.0.0',
        'hinglish',
        'PayTrail Terms & Conditions (Hinglish - Needs Legal Review)',
        'hash_terms_hinglish_1.0.0',
        '{"contract": "Creator Invoicing & Automated Reminders", "age_limit": "18+ Only", "brand_warranty": "Creator guarantee karta hai ki brand contact share karne ka right unke paas hai"}'::jsonb
    )
ON CONFLICT (type, version, language) DO UPDATE
SET title = EXCLUDED.title,
    summary = EXCLUDED.summary;
