-- ==============================================================================
-- PayTrail Database Migration: Phase 13 - Brand Approval Portal & Payment Claim
-- Cryptographically secure tokenized invoice review and fraud-resistant settlement
-- ==============================================================================

-- 1. Invoice Portal Tokens Table (Stores SHA-256 hashes, never raw tokens)
CREATE TABLE IF NOT EXISTS public.invoice_portal_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + interval '30 days'),
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    last_accessed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_invoice_portal_tokens_hash ON public.invoice_portal_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_invoice_portal_tokens_invoice_id ON public.invoice_portal_tokens(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_portal_tokens_user_id ON public.invoice_portal_tokens(user_id);

-- 2. Invoice Portal Activity Log (Forensic audit trail of brand interactions)
CREATE TABLE IF NOT EXISTS public.invoice_portal_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    portal_token_id UUID REFERENCES public.invoice_portal_tokens(id) ON DELETE SET NULL,
    activity_type TEXT NOT NULL CHECK (
        activity_type IN (
            'viewed',
            'approved',
            'changes_requested',
            'dispute_raised',
            'payment_claimed',
            'payment_confirmed',
            'payment_rejected'
        )
    ),
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_portal_activities_invoice_id ON public.invoice_portal_activities(invoice_id);
CREATE INDEX IF NOT EXISTS idx_portal_activities_created_at ON public.invoice_portal_activities(created_at);

-- 3. Add payment_claim and portal_status tracking to invoices table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'invoices'
          AND column_name = 'payment_claim'
    ) THEN
        ALTER TABLE public.invoices
        ADD COLUMN payment_claim JSONB;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'invoices'
          AND column_name = 'brand_approval_status'
    ) THEN
        ALTER TABLE public.invoices
        ADD COLUMN brand_approval_status TEXT DEFAULT 'pending'
        CHECK (brand_approval_status IN ('pending', 'approved', 'changes_requested', 'disputed', 'payment_claimed', 'paid'));
    END IF;
END $$;

-- 4. Enable Row-Level Security
ALTER TABLE public.invoice_portal_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_portal_activities ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies: Creators manage their own invoice tokens
CREATE POLICY "Creators can manage their invoice portal tokens"
    ON public.invoice_portal_tokens FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role full access to invoice_portal_tokens"
    ON public.invoice_portal_tokens FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

-- 6. RLS Policies: Creators can view activities on their invoices
CREATE POLICY "Creators can view activities on their invoices"
    ON public.invoice_portal_activities FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.invoices
            WHERE invoices.id = invoice_portal_activities.invoice_id
              AND invoices.user_id = auth.uid()
        )
    );

CREATE POLICY "Service role full access to invoice_portal_activities"
    ON public.invoice_portal_activities FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);
