-- ==============================================================================
-- PayTrail Security Hardening Migration - Phase 2: Database and Access Control
-- Strict RLS Isolation, Parent-Child Integrity, Privilege Escalation Guard, Indexes
-- ==============================================================================

-- 1. Create audit_log table if not exists (append-only ledger for compliance)
CREATE TABLE IF NOT EXISTS public.audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT,
    entity_id TEXT,
    ip_address TEXT,
    user_agent TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Create whatsapp_messages table if not exists (secure message delivery log)
CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    deal_id UUID REFERENCES public.deals(id) ON DELETE CASCADE,
    contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
    phone TEXT NOT NULL,
    direction TEXT NOT NULL CHECK (direction IN ('outbound', 'inbound')),
    message_id TEXT,
    template_name TEXT,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'read', 'failed')),
    error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on all creator tables (idempotent)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;

-- 3. Performance Indexes to accelerate RLS subquery execution
CREATE INDEX IF NOT EXISTS idx_deals_user_id ON public.deals(user_id);
CREATE INDEX IF NOT EXISTS idx_milestones_deal_id ON public.milestones(deal_id);
CREATE INDEX IF NOT EXISTS idx_invoices_user_deal ON public.invoices(user_id, deal_id);
CREATE INDEX IF NOT EXISTS idx_payments_user_milestone ON public.payments(user_id, milestone_id);
CREATE INDEX IF NOT EXISTS idx_reminders_user_milestone ON public.reminders(user_id, milestone_id);
CREATE INDEX IF NOT EXISTS idx_contacts_user_brand ON public.contacts(user_id, brand_id);
CREATE INDEX IF NOT EXISTS idx_brands_created_by ON public.brands(created_by);
CREATE INDEX IF NOT EXISTS idx_brand_reports_user_brand ON public.brand_reports(user_id, brand_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_user_action ON public.audit_log(user_id, action);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_user_deal ON public.whatsapp_messages(user_id, deal_id);

-- 4. Privilege Escalation Guard on profiles.plan
-- Prevents clients from updating their subscription plan through client-side Supabase calls
CREATE OR REPLACE FUNCTION public.prevent_unauthorized_plan_update()
RETURNS TRIGGER AS $$
BEGIN
    -- If plan is being altered and current session role is authenticated (not service_role)
    IF (OLD.plan IS DISTINCT FROM NEW.plan) AND (auth.role() = 'authenticated') THEN
        RAISE EXCEPTION 'Unauthorized: Creator tier plan modifications require verified billing confirmation via service role.';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_prevent_unauthorized_plan_update ON public.profiles;
CREATE TRIGGER trg_prevent_unauthorized_plan_update
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.prevent_unauthorized_plan_update();

-- ==============================================================================
-- 5. HARDENED ROW LEVEL SECURITY POLICIES
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- PROFILES POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
    ON public.profiles FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

-- ------------------------------------------------------------------------------
-- BRANDS POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can read brands" ON public.brands;
CREATE POLICY "Authenticated users can read brands"
    ON public.brands FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert brands" ON public.brands;
CREATE POLICY "Authenticated users can insert brands"
    ON public.brands FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "Creators can update brands they created" ON public.brands;
CREATE POLICY "Creators can update brands they created"
    ON public.brands FOR UPDATE
    TO authenticated
    USING (auth.uid() = created_by)
    WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "Creators can delete brands they created" ON public.brands;
CREATE POLICY "Creators can delete brands they created"
    ON public.brands FOR DELETE
    TO authenticated
    USING (auth.uid() = created_by);

-- ------------------------------------------------------------------------------
-- CONTACTS POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can manage own contacts" ON public.contacts;
DROP POLICY IF EXISTS "Users can read own contacts" ON public.contacts;
DROP POLICY IF EXISTS "Users can insert own contacts" ON public.contacts;
DROP POLICY IF EXISTS "Users can update own contacts" ON public.contacts;
DROP POLICY IF EXISTS "Users can delete own contacts" ON public.contacts;

CREATE POLICY "Users can read own contacts"
    ON public.contacts FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own contacts"
    ON public.contacts FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own contacts"
    ON public.contacts FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own contacts"
    ON public.contacts FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- DEALS POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can manage own deals" ON public.deals;
DROP POLICY IF EXISTS "Users can read own deals" ON public.deals;
DROP POLICY IF EXISTS "Users can insert own deals" ON public.deals;
DROP POLICY IF EXISTS "Users can update own deals" ON public.deals;
DROP POLICY IF EXISTS "Users can delete own deals" ON public.deals;

CREATE POLICY "Users can read own deals"
    ON public.deals FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own deals"
    ON public.deals FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own deals"
    ON public.deals FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own deals"
    ON public.deals FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- MILESTONES POLICIES (Parent Deal Ownership Check)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can read own deal milestones" ON public.milestones;
CREATE POLICY "Users can read own deal milestones"
    ON public.milestones FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.deals
            WHERE deals.id = milestones.deal_id
            AND deals.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Users can insert own deal milestones" ON public.milestones;
CREATE POLICY "Users can insert own deal milestones"
    ON public.milestones FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.deals
            WHERE deals.id = milestones.deal_id
            AND deals.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Users can update own deal milestones" ON public.milestones;
CREATE POLICY "Users can update own deal milestones"
    ON public.milestones FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.deals
            WHERE deals.id = milestones.deal_id
            AND deals.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.deals
            WHERE deals.id = milestones.deal_id
            AND deals.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Users can delete own deal milestones" ON public.milestones;
CREATE POLICY "Users can delete own deal milestones"
    ON public.milestones FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.deals
            WHERE deals.id = milestones.deal_id
            AND deals.user_id = auth.uid()
        )
    );

-- ------------------------------------------------------------------------------
-- INVOICES POLICIES (Enforces User ID + Parent Deal Ownership)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can manage own invoices" ON public.invoices;
DROP POLICY IF EXISTS "Users can read own invoices" ON public.invoices;
DROP POLICY IF EXISTS "Users can insert own invoices" ON public.invoices;
DROP POLICY IF EXISTS "Users can update own invoices" ON public.invoices;
DROP POLICY IF EXISTS "Users can delete own invoices" ON public.invoices;

CREATE POLICY "Users can read own invoices"
    ON public.invoices FOR SELECT
    TO authenticated
    USING (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.deals
            WHERE deals.id = invoices.deal_id
            AND deals.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert own invoices"
    ON public.invoices FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.deals
            WHERE deals.id = invoices.deal_id
            AND deals.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can update own invoices"
    ON public.invoices FOR UPDATE
    TO authenticated
    USING (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.deals
            WHERE deals.id = invoices.deal_id
            AND deals.user_id = auth.uid()
        )
    )
    WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.deals
            WHERE deals.id = invoices.deal_id
            AND deals.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete own invoices"
    ON public.invoices FOR DELETE
    TO authenticated
    USING (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.deals
            WHERE deals.id = invoices.deal_id
            AND deals.user_id = auth.uid()
        )
    );

-- ------------------------------------------------------------------------------
-- PAYMENTS POLICIES (Enforces User ID + Milestone & Deal Ownership)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can manage own payments" ON public.payments;
DROP POLICY IF EXISTS "Users can read own payments" ON public.payments;
DROP POLICY IF EXISTS "Users can insert own payments" ON public.payments;
DROP POLICY IF EXISTS "Users can update own payments" ON public.payments;
DROP POLICY IF EXISTS "Users can delete own payments" ON public.payments;

CREATE POLICY "Users can read own payments"
    ON public.payments FOR SELECT
    TO authenticated
    USING (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.milestones
            JOIN public.deals ON deals.id = milestones.deal_id
            WHERE milestones.id = payments.milestone_id
            AND deals.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert own payments"
    ON public.payments FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.milestones
            JOIN public.deals ON deals.id = milestones.deal_id
            WHERE milestones.id = payments.milestone_id
            AND deals.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can update own payments"
    ON public.payments FOR UPDATE
    TO authenticated
    USING (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.milestones
            JOIN public.deals ON deals.id = milestones.deal_id
            WHERE milestones.id = payments.milestone_id
            AND deals.user_id = auth.uid()
        )
    )
    WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.milestones
            JOIN public.deals ON deals.id = milestones.deal_id
            WHERE milestones.id = payments.milestone_id
            AND deals.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete own payments"
    ON public.payments FOR DELETE
    TO authenticated
    USING (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.milestones
            JOIN public.deals ON deals.id = milestones.deal_id
            WHERE milestones.id = payments.milestone_id
            AND deals.user_id = auth.uid()
        )
    );

-- ------------------------------------------------------------------------------
-- REMINDERS POLICIES (Enforces User ID + Milestone & Deal Ownership)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can manage own reminders" ON public.reminders;
DROP POLICY IF EXISTS "Users can read own reminders" ON public.reminders;
DROP POLICY IF EXISTS "Users can insert own reminders" ON public.reminders;
DROP POLICY IF EXISTS "Users can update own reminders" ON public.reminders;
DROP POLICY IF EXISTS "Users can delete own reminders" ON public.reminders;

CREATE POLICY "Users can read own reminders"
    ON public.reminders FOR SELECT
    TO authenticated
    USING (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.milestones
            JOIN public.deals ON deals.id = milestones.deal_id
            WHERE milestones.id = reminders.milestone_id
            AND deals.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert own reminders"
    ON public.reminders FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.milestones
            JOIN public.deals ON deals.id = milestones.deal_id
            WHERE milestones.id = reminders.milestone_id
            AND deals.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can update own reminders"
    ON public.reminders FOR UPDATE
    TO authenticated
    USING (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.milestones
            JOIN public.deals ON deals.id = milestones.deal_id
            WHERE milestones.id = reminders.milestone_id
            AND deals.user_id = auth.uid()
        )
    )
    WITH CHECK (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.milestones
            JOIN public.deals ON deals.id = milestones.deal_id
            WHERE milestones.id = reminders.milestone_id
            AND deals.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete own reminders"
    ON public.reminders FOR DELETE
    TO authenticated
    USING (
        auth.uid() = user_id AND
        EXISTS (
            SELECT 1 FROM public.milestones
            JOIN public.deals ON deals.id = milestones.deal_id
            WHERE milestones.id = reminders.milestone_id
            AND deals.user_id = auth.uid()
        )
    );

-- ------------------------------------------------------------------------------
-- REMINDER RULES POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can manage own reminder rules" ON public.reminder_rules;
DROP POLICY IF EXISTS "Users can read own reminder rules" ON public.reminder_rules;
DROP POLICY IF EXISTS "Users can insert own reminder rules" ON public.reminder_rules;
DROP POLICY IF EXISTS "Users can update own reminder rules" ON public.reminder_rules;
DROP POLICY IF EXISTS "Users can delete own reminder rules" ON public.reminder_rules;

CREATE POLICY "Users can read own reminder rules"
    ON public.reminder_rules FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own reminder rules"
    ON public.reminder_rules FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own reminder rules"
    ON public.reminder_rules FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own reminder rules"
    ON public.reminder_rules FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- BRAND REPORTS POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can manage own brand reports" ON public.brand_reports;
DROP POLICY IF EXISTS "Users can read own brand reports" ON public.brand_reports;
DROP POLICY IF EXISTS "Users can insert own brand reports" ON public.brand_reports;
DROP POLICY IF EXISTS "Users can update own brand reports" ON public.brand_reports;
DROP POLICY IF EXISTS "Users can delete own brand reports" ON public.brand_reports;

CREATE POLICY "Users can read own brand reports"
    ON public.brand_reports FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own brand reports"
    ON public.brand_reports FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own brand reports"
    ON public.brand_reports FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own brand reports"
    ON public.brand_reports FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- WHATSAPP MESSAGES POLICIES
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can read own whatsapp messages" ON public.whatsapp_messages;
CREATE POLICY "Users can read own whatsapp messages"
    ON public.whatsapp_messages FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own whatsapp messages" ON public.whatsapp_messages;
CREATE POLICY "Users can insert own whatsapp messages"
    ON public.whatsapp_messages FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own whatsapp messages" ON public.whatsapp_messages;
CREATE POLICY "Users can update own whatsapp messages"
    ON public.whatsapp_messages FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own whatsapp messages" ON public.whatsapp_messages;
CREATE POLICY "Users can delete own whatsapp messages"
    ON public.whatsapp_messages FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- AUDIT LOG POLICIES (Append-only by authenticated users, immutable & non-deletable)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can read own audit logs" ON public.audit_log;
CREATE POLICY "Users can read own audit logs"
    ON public.audit_log FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own audit logs" ON public.audit_log;
CREATE POLICY "Users can insert own audit logs"
    ON public.audit_log FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- Explicitly NO UPDATE policy and NO DELETE policy created for audit_log.
-- Even authenticated users cannot edit or delete audit trail records!

-- ==============================================================================
-- 6. REVOKE UNNECESSARY PRIVILEGES FROM ANON ROLE
-- ==============================================================================
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;

-- Explicitly allow anon only to view the global brand directory for public discovery
GRANT SELECT ON public.brands TO anon;
