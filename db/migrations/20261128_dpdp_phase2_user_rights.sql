-- ==============================================================================
-- PayTrail DPDP Act 2023 & Rules 2025: Phase 2 Migration
-- Privacy Center, User Rights, Erasure Grace Period, Nomination & Grievances
-- Date: 2026-11-28
-- Target Status: Designed to Support DPDP Act, 2023 Compliance
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. PRIVACY REQUESTS TABLE (Central Ledger for User Rights Requests)
-- Tracks formal statutory requests under Sections 11, 12, 13, and 14
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.privacy_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    request_type TEXT NOT NULL CHECK (request_type IN (
        'access_export',
        'correction',
        'erasure',
        'grievance',
        'nomination'
    )),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
        'pending',
        'processing',
        'completed',
        'cancelled',
        'rejected'
    )),
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    target_completion_date TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_privacy_requests_user ON public.privacy_requests(user_id, request_type);
CREATE INDEX IF NOT EXISTS idx_privacy_requests_status ON public.privacy_requests(status);

ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS privacy_requests_user_read ON public.privacy_requests;
CREATE POLICY privacy_requests_user_read
    ON public.privacy_requests
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS privacy_requests_user_insert ON public.privacy_requests;
CREATE POLICY privacy_requests_user_insert
    ON public.privacy_requests
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 2. USER NOMINATIONS TABLE (Section 14 Right to Nominate)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_nominations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
    nominee_name TEXT NOT NULL,
    nominee_email TEXT NOT NULL,
    relationship TEXT,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_nominations_user ON public.user_nominations(user_id);

ALTER TABLE public.user_nominations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_nominations_user_read ON public.user_nominations;
CREATE POLICY user_nominations_user_read
    ON public.user_nominations
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS user_nominations_user_insert ON public.user_nominations;
CREATE POLICY user_nominations_user_insert
    ON public.user_nominations
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS user_nominations_user_update ON public.user_nominations;
CREATE POLICY user_nominations_user_update
    ON public.user_nominations
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 3. ACCOUNT DELETION REQUESTS TABLE (14-Day Cancellable Grace Period)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
    status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled', 'executed')),
    grace_period_days INT NOT NULL DEFAULT 14,
    scheduled_purge_at TIMESTAMPTZ NOT NULL,
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    cancelled_at TIMESTAMPTZ,
    executed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_account_deletion_user ON public.account_deletion_requests(user_id, status);

ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS account_deletion_user_read ON public.account_deletion_requests;
CREATE POLICY account_deletion_user_read
    ON public.account_deletion_requests
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS account_deletion_user_insert ON public.account_deletion_requests;
CREATE POLICY account_deletion_user_insert
    ON public.account_deletion_requests
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS account_deletion_user_update ON public.account_deletion_requests;
CREATE POLICY account_deletion_user_update
    ON public.account_deletion_requests
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 4. STATUTORY TAX ARCHIVES TABLE (Legal Hold Under Income Tax Act & CGST Act)
-- Preserves minimal essential tax invoice records after account closure
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.statutory_tax_archives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    invoice_id UUID NOT NULL,
    invoice_number TEXT NOT NULL,
    creator_legal_name TEXT NOT NULL,
    creator_pan_encrypted TEXT NOT NULL,
    creator_gstin_encrypted TEXT,
    brand_name TEXT NOT NULL,
    gross_amount_paise BIGINT NOT NULL,
    tax_amount_paise BIGINT NOT NULL,
    invoice_pdf_url TEXT NOT NULL,
    invoice_date DATE NOT NULL,
    retention_until DATE NOT NULL, -- Configurable window (Default: 8 years)
    legal_basis TEXT NOT NULL DEFAULT 'Income Tax Act 1961 Sec 44AA & CGST Act 2017 Sec 36',
    archived_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tax_archives_user ON public.statutory_tax_archives(user_id);
CREATE INDEX IF NOT EXISTS idx_tax_archives_retention ON public.statutory_tax_archives(retention_until);

ALTER TABLE public.statutory_tax_archives ENABLE ROW LEVEL SECURITY;

-- General application users cannot query or mutate archived tax records directly
REVOKE ALL ON public.statutory_tax_archives FROM anon, authenticated;

-- Service role full access for audit and statutory export
DROP POLICY IF EXISTS tax_archives_service_access ON public.statutory_tax_archives;
CREATE POLICY tax_archives_service_access
    ON public.statutory_tax_archives
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- ------------------------------------------------------------------------------
-- 5. GRIEVANCE TICKETS TABLE (Section 13 Grievance Redressal Desk)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.grievance_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_number TEXT UNIQUE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    complainant_name TEXT NOT NULL,
    complainant_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN (
        'data_access',
        'data_correction',
        'unauthorized_processing',
        'erasure',
        'consent_issue',
        'general_privacy'
    )),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN (
        'open',
        'acknowledged',
        'under_investigation',
        'resolved',
        'closed',
        'escalated'
    )),
    target_resolution_date TIMESTAMPTZ NOT NULL,
    acknowledgement_sent_at TIMESTAMPTZ,
    resolution_notes TEXT,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_grievance_tickets_user ON public.grievance_tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_grievance_tickets_status ON public.grievance_tickets(status);

ALTER TABLE public.grievance_tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS grievance_tickets_user_read ON public.grievance_tickets;
CREATE POLICY grievance_tickets_user_read
    ON public.grievance_tickets
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS grievance_tickets_user_insert ON public.grievance_tickets;
CREATE POLICY grievance_tickets_user_insert
    ON public.grievance_tickets
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);
