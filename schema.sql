-- ==============================================================================
-- PayTrail Database & Authentication Schema
-- Project Dashboard: https://supabase.com/dashboard/project/xfexlwjauryxzxrfsjxp
-- SQL Editor: https://supabase.com/dashboard/project/xfexlwjauryxzxrfsjxp/sql/new
--
-- INSTRUCTIONS:
-- 1. Open your Supabase Dashboard at the link above.
-- 2. Navigate to "SQL Editor" in the left sidebar.
-- 3. Click "New Query", paste the entire contents of this file, and click "Run".
-- 4. All tables, triggers, indexes, and Row Level Security (RLS) policies will be
--    instantly provisioned and ready for creator authentication.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXTENSIONS
-- ------------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 2. COMMON UTILITY FUNCTIONS
-- ------------------------------------------------------------------------------
-- Automatically updates updated_at column on row changes
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ------------------------------------------------------------------------------
-- 3. PROFILES TABLE (AUTHENTICATION & CREATOR IDENTITY)
-- Extends Supabase auth.users with creator profile, tax info, and payout details.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT '',
    handle TEXT UNIQUE NOT NULL,
    business_name TEXT NOT NULL DEFAULT '',
    pan TEXT NOT NULL DEFAULT '',
    gstin TEXT,
    address TEXT NOT NULL DEFAULT '',
    upi_id TEXT NOT NULL DEFAULT '',
    bank_details JSONB,
    plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro')),
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_profiles_handle ON public.profiles(handle);
CREATE INDEX IF NOT EXISTS idx_profiles_onboarding ON public.profiles(onboarding_completed);

DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- AUTH HOOK: AUTOMATIC USER PROVISIONING
-- Whenever a user signs up (Email or Google OAuth), automatically creates:
-- 1. Profile row in public.profiles with onboarding_completed = false
-- 2. Default reminder rules (3 days before, on due date, 3, 7, 14 days overdue)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    clean_handle TEXT;
BEGIN
    -- Derive a unique initial handle from email or user id
    clean_handle := LOWER(
        SPLIT_PART(COALESCE(NEW.email, 'creator'), '@', 1) || '_' ||
        SUBSTRING(REPLACE(NEW.id::text, '-', '') FROM 1 FOR 6)
    );

    -- 1. Insert Profile
    INSERT INTO public.profiles (
        id,
        full_name,
        handle,
        business_name,
        pan,
        gstin,
        address,
        upi_id,
        onboarding_completed
    )
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
        clean_handle,
        COALESCE(NEW.raw_user_meta_data->>'business_name', ''),
        '',
        NULL,
        '',
        '',
        FALSE
    )
    ON CONFLICT (id) DO NOTHING;

    -- 2. Seed Default Reminder Schedule
    INSERT INTO public.reminder_rules (
        user_id,
        name,
        steps,
        is_default
    )
    VALUES (
        NEW.id,
        'Standard Follow-up Cadence',
        '[
            {"offset_days": -3, "channel": "email", "template_id": "upcoming_reminder"},
            {"offset_days": 0, "channel": "email", "template_id": "due_date_reminder"},
            {"offset_days": 3, "channel": "email", "template_id": "overdue_soft"},
            {"offset_days": 7, "channel": "email", "template_id": "overdue_firm"},
            {"offset_days": 14, "channel": "email", "template_id": "overdue_escalation"}
        ]'::jsonb,
        TRUE
    )
    ON CONFLICT DO NOTHING;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Bind trigger to auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 4. BRANDS TABLE
-- Shared directory of sponsor brands and marketing agencies.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.brands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    website TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_brands_name ON public.brands(LOWER(name));
CREATE INDEX IF NOT EXISTS idx_brands_category ON public.brands(category);

DROP TRIGGER IF EXISTS set_brands_updated_at ON public.brands;
CREATE TRIGGER set_brands_updated_at
    BEFORE UPDATE ON public.brands
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 5. CONTACTS TABLE
-- Contact persons at sponsor brands (marketing, finance/accounts, agency, manager).
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('marketing', 'finance', 'agency', 'manager')),
    email TEXT NOT NULL,
    phone TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON public.contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_brand_id ON public.contacts(brand_id);
CREATE INDEX IF NOT EXISTS idx_contacts_role ON public.contacts(role);

DROP TRIGGER IF EXISTS set_contacts_updated_at ON public.contacts;
CREATE TRIGGER set_contacts_updated_at
    BEFORE UPDATE ON public.contacts
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 6. DEALS TABLE
-- Commercial brand sponsorship campaigns.
-- ALL money is stored as 64-bit integer paise (1 INR = 100 paise).
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
    campaign_name TEXT NOT NULL,
    deliverables TEXT NOT NULL,
    total_amount_paise BIGINT NOT NULL CHECK (total_amount_paise > 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    payment_terms_days INTEGER NOT NULL DEFAULT 30 CHECK (payment_terms_days >= 0),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'pending', 'partially_paid', 'overdue', 'paid', 'disputed')),
    notes TEXT,
    deal_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_deals_user_id ON public.deals(user_id);
CREATE INDEX IF NOT EXISTS idx_deals_brand_id ON public.deals(brand_id);
CREATE INDEX IF NOT EXISTS idx_deals_status ON public.deals(status);
CREATE INDEX IF NOT EXISTS idx_deals_deal_date ON public.deals(deal_date);

DROP TRIGGER IF EXISTS set_deals_updated_at ON public.deals;
CREATE TRIGGER set_deals_updated_at
    BEFORE UPDATE ON public.deals
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 7. MILESTONES TABLE
-- Milestone tranches (Advance, On-Posting, On-Completion, Custom).
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
    label TEXT NOT NULL CHECK (label IN ('advance', 'on_posting', 'on_completion', 'custom')),
    custom_label TEXT,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    due_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'partially_paid', 'overdue', 'paid', 'disputed')),
    paid_amount_paise BIGINT NOT NULL DEFAULT 0 CHECK (paid_amount_paise >= 0),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_milestones_deal_id ON public.milestones(deal_id);
CREATE INDEX IF NOT EXISTS idx_milestones_due_date ON public.milestones(due_date);
CREATE INDEX IF NOT EXISTS idx_milestones_status ON public.milestones(status);

DROP TRIGGER IF EXISTS set_milestones_updated_at ON public.milestones;
CREATE TRIGGER set_milestones_updated_at
    BEFORE UPDATE ON public.milestones
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 8. INVOICES TABLE
-- GST-compliant, TDS-aware invoices with auto-numbering per user.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
    milestone_id UUID REFERENCES public.milestones(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    invoice_number TEXT NOT NULL,
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00 CHECK (gst_rate >= 0),
    tds_rate NUMERIC(5, 2) NOT NULL DEFAULT 10.00 CHECK (tds_rate >= 0),
    subtotal_paise BIGINT NOT NULL CHECK (subtotal_paise >= 0),
    tax_paise BIGINT NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
    total_paise BIGINT NOT NULL CHECK (total_paise >= 0),
    pdf_url TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'paid', 'overdue', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_user_invoice_number UNIQUE (user_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS idx_invoices_user_id ON public.invoices(user_id);
CREATE INDEX IF NOT EXISTS idx_invoices_deal_id ON public.invoices(deal_id);
CREATE INDEX IF NOT EXISTS idx_invoices_milestone_id ON public.invoices(milestone_id);
CREATE INDEX IF NOT EXISTS idx_invoices_due_date ON public.invoices(due_date);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);

DROP TRIGGER IF EXISTS set_invoices_updated_at ON public.invoices;
CREATE TRIGGER set_invoices_updated_at
    BEFORE UPDATE ON public.invoices
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 9. PAYMENTS TABLE
-- Ledger of recorded settlements towards milestone amounts.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    milestone_id UUID NOT NULL REFERENCES public.milestones(id) ON DELETE CASCADE,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    paid_on DATE NOT NULL DEFAULT CURRENT_DATE,
    method TEXT NOT NULL DEFAULT 'bank_transfer' CHECK (method IN ('upi', 'bank_transfer', 'neft', 'rtgs', 'imps', 'cheque', 'other')),
    reference TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_milestone_id ON public.payments(milestone_id);
CREATE INDEX IF NOT EXISTS idx_payments_paid_on ON public.payments(paid_on);

DROP TRIGGER IF EXISTS set_payments_updated_at ON public.payments;
CREATE TRIGGER set_payments_updated_at
    BEFORE UPDATE ON public.payments
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 10. REMINDER_RULES TABLE
-- Customizable follower-up schedules per creator.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reminder_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_reminder_rules_user_id ON public.reminder_rules(user_id);

DROP TRIGGER IF EXISTS set_reminder_rules_updated_at ON public.reminder_rules;
CREATE TRIGGER set_reminder_rules_updated_at
    BEFORE UPDATE ON public.reminder_rules
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 11. REMINDERS TABLE
-- Concrete queue of scheduled, sent, and failed reminder emails.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reminders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    milestone_id UUID NOT NULL REFERENCES public.milestones(id) ON DELETE CASCADE,
    contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
    channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email')),
    template TEXT NOT NULL,
    scheduled_for TIMESTAMPTZ NOT NULL,
    sent_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'sent', 'failed', 'cancelled')),
    error TEXT,
    idempotency_key TEXT UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_reminders_user_id ON public.reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_reminders_milestone_id ON public.reminders(milestone_id);
CREATE INDEX IF NOT EXISTS idx_reminders_status ON public.reminders(status);
CREATE INDEX IF NOT EXISTS idx_reminders_scheduled_for ON public.reminders(scheduled_for);

DROP TRIGGER IF EXISTS set_reminders_updated_at ON public.reminders;
CREATE TRIGGER set_reminders_updated_at
    BEFORE UPDATE ON public.reminders
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 12. BRAND_REPORTS TABLE
-- Creator-submitted payment reliability ratings and late payment metrics.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.brand_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
    days_late INTEGER NOT NULL DEFAULT 0,
    needed_chasing BOOLEAN NOT NULL DEFAULT FALSE,
    disputed BOOLEAN NOT NULL DEFAULT FALSE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_brand_reports_brand_id ON public.brand_reports(brand_id);
CREATE INDEX IF NOT EXISTS idx_brand_reports_user_id ON public.brand_reports(user_id);

DROP TRIGGER IF EXISTS set_brand_reports_updated_at ON public.brand_reports;
CREATE TRIGGER set_brand_reports_updated_at
    BEFORE UPDATE ON public.brand_reports
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 13. AUDIT LOG & WHATSAPP LOGGING TABLES
-- ==============================================================================

-- Audit log (append-only ledger for compliance)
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

-- WhatsApp messages log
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

-- Indexes for audit_log and whatsapp_messages
CREATE INDEX IF NOT EXISTS idx_audit_log_user_action ON public.audit_log(user_id, action);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_user_deal ON public.whatsapp_messages(user_id, deal_id);

-- Performance Indexes to accelerate RLS subquery execution
CREATE INDEX IF NOT EXISTS idx_deals_user_id ON public.deals(user_id);
CREATE INDEX IF NOT EXISTS idx_milestones_deal_id ON public.milestones(deal_id);
CREATE INDEX IF NOT EXISTS idx_invoices_user_deal ON public.invoices(user_id, deal_id);
CREATE INDEX IF NOT EXISTS idx_payments_user_milestone ON public.payments(user_id, milestone_id);
CREATE INDEX IF NOT EXISTS idx_reminders_user_milestone ON public.reminders(user_id, milestone_id);
CREATE INDEX IF NOT EXISTS idx_contacts_user_brand ON public.contacts(user_id, brand_id);
CREATE INDEX IF NOT EXISTS idx_brands_created_by ON public.brands(created_by);
CREATE INDEX IF NOT EXISTS idx_brand_reports_user_brand ON public.brand_reports(user_id, brand_id);

-- Privilege Escalation Guard on profiles.plan
CREATE OR REPLACE FUNCTION public.prevent_unauthorized_plan_update()
RETURNS TRIGGER AS $$
BEGIN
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
-- 14. ROW LEVEL SECURITY (RLS) POLICIES
-- Strict creator data isolation with parent deal verification and defense-in-depth.
-- ==============================================================================

-- Enable RLS across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;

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

-- ==============================================================================
-- 15. REVOKE UNNECESSARY PRIVILEGES FROM ANON ROLE
-- ==============================================================================
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;

-- Explicitly allow anon only to view the global brand directory for public discovery
GRANT SELECT ON public.brands TO anon;

-- ==============================================================================
-- 14. INITIAL VERIFIED BRAND DATA (INDIAN CREATOR ECOSYSTEM)
-- Pre-populates common sponsor brands so creators can immediately log deals.
-- ==============================================================================
INSERT INTO public.brands (name, category, website)
VALUES
    ('Cred', 'Fintech', 'cred.club'),
    ('Zepto', 'Quick Commerce', 'zeptonow.com'),
    ('Mamaearth', 'Beauty & Personal Care', 'mamaearth.in'),
    ('Boat', 'Consumer Electronics', 'boat-lifestyle.com'),
    ('Zomato', 'Food & Delivery', 'zomato.com'),
    ('Swiggy', 'Food & Delivery', 'swiggy.com'),
    ('Urban Company', 'Services', 'urbancompany.com'),
    ('Nykaa', 'Beauty & Fashion', 'nykaa.com')
ON CONFLICT DO NOTHING;


-- ==============================================================================
-- 15. PRIVATE STORAGE BUCKET CONFIGURATION (INVOICE PDFS)
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'invoices',
    'invoices',
    false,
    10485760, -- 10MB limit
    ARRAY['application/pdf']::text[]
)
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['application/pdf']::text[];

ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creator can read own invoice files" ON storage.objects;
CREATE POLICY "Creator can read own invoice files"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'invoices' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "Creator can upload own invoice files" ON storage.objects;
CREATE POLICY "Creator can upload own invoice files"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'invoices' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "Creator can update own invoice files" ON storage.objects;
CREATE POLICY "Creator can update own invoice files"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'invoices' AND
        (storage.foldername(name))[1] = auth.uid()::text
    )
    WITH CHECK (
        bucket_id = 'invoices' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "Creator can delete own invoice files" ON storage.objects;
CREATE POLICY "Creator can delete own invoice files"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'invoices' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );

-- ==============================================================================
-- 16. PROCESSED WEBHOOKS LEDGER (REPLAY ATTACK PROTECTION)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.processed_webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'whatsapp')),
    webhook_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload_hash TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_webhook_provider_id UNIQUE (provider, webhook_id)
);

CREATE INDEX IF NOT EXISTS idx_processed_webhooks_lookup ON public.processed_webhooks (provider, webhook_id);
ALTER TABLE public.processed_webhooks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.processed_webhooks FROM anon;
REVOKE ALL ON public.processed_webhooks FROM authenticated;

-- ==============================================================================
-- 17. ACCOUNT DEACTIVATION & STATUTORY ANONYMIZATION FUNCTION (DPDP ACT 2023)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.anonymize_and_deactivate_creator_account(target_user_id UUID)
RETURNS VOID AS $$
BEGIN
    DELETE FROM public.contacts WHERE user_id = target_user_id;
    DELETE FROM public.reminders WHERE user_id = target_user_id;
    DELETE FROM public.reminder_rules WHERE user_id = target_user_id;
    DELETE FROM public.whatsapp_messages WHERE user_id = target_user_id;

    UPDATE public.profiles
    SET
        full_name = 'Deactivated Creator',
        business_name = 'Archived Studio',
        handle = 'deactivated_' || substr(gen_random_uuid()::text, 1, 8),
        address = '[REDACTED_PER_DPDP_ACT]',
        upi_id = '',
        bank_details = NULL,
        onboarding_completed = FALSE,
        plan = 'free',
        updated_at = now()
    WHERE id = target_user_id;

    UPDATE public.deals
    SET
        status = 'cancelled',
        notes = '[Account closed by creator]',
        updated_at = now()
    WHERE user_id = target_user_id AND status = 'draft';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ==============================================================================
-- 29. SUBSCRIPTION BILLING & TRANSACTIONS (PHASE 1)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.billing_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    business_name TEXT NOT NULL DEFAULT '',
    gstin TEXT,
    address_line1 TEXT NOT NULL,
    address_line2 TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'India',
    terms_accepted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    terms_version TEXT NOT NULL DEFAULT '2026.1',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_billing_profiles_user UNIQUE (user_id)
);

CREATE INDEX IF NOT EXISTS idx_billing_profiles_user ON public.billing_profiles(user_id);
ALTER TABLE public.billing_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own billing profile" ON public.billing_profiles;
CREATE POLICY "Users can read own billing profile"
    ON public.billing_profiles FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own billing profile" ON public.billing_profiles;
CREATE POLICY "Users can insert own billing profile"
    ON public.billing_profiles FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own billing profile" ON public.billing_profiles;
CREATE POLICY "Users can update own billing profile"
    ON public.billing_profiles FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.pending_checkout (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL CHECK (plan IN ('basic', 'pro')),
    billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
    subscription_id TEXT NOT NULL,
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
    gst_paise BIGINT NOT NULL DEFAULT 0,
    total_paise BIGINT NOT NULL CHECK (total_paise >= 0),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired', 'failed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_pending_checkout_user ON public.pending_checkout(user_id);
CREATE INDEX IF NOT EXISTS idx_pending_checkout_sub ON public.pending_checkout(subscription_id);
ALTER TABLE public.pending_checkout ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own pending checkout" ON public.pending_checkout;
CREATE POLICY "Users can read own pending checkout"
    ON public.pending_checkout FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own pending checkout" ON public.pending_checkout;
CREATE POLICY "Users can insert own pending checkout"
    ON public.pending_checkout FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    razorpay_subscription_id TEXT NOT NULL UNIQUE,
    razorpay_customer_id TEXT,
    plan TEXT NOT NULL CHECK (plan IN ('basic', 'pro')),
    billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
    status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'authenticated', 'active', 'pending', 'halted', 'cancelled', 'completed', 'expired')),
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
    cancelled_at TIMESTAMPTZ,
    latest_payment_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_subscriptions_user UNIQUE (user_id)
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON public.subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_rzp_id ON public.subscriptions(razorpay_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON public.subscriptions(status);
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own subscription" ON public.subscriptions;
CREATE POLICY "Users can read own subscription"
    ON public.subscriptions FOR SELECT
    USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.email_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_email TEXT NOT NULL,
    template TEXT NOT NULL,
    subject TEXT NOT NULL,
    idempotency_key TEXT NOT NULL UNIQUE,
    resend_message_id TEXT,
    status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'mock')),
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_email_log_key ON public.email_log(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_email_log_recipient ON public.email_log(recipient_email);
ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_log FROM anon;
REVOKE ALL ON public.email_log FROM authenticated;

DROP TRIGGER IF EXISTS set_billing_profiles_updated_at ON public.billing_profiles;
CREATE TRIGGER set_billing_profiles_updated_at
    BEFORE UPDATE ON public.billing_profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_pending_checkout_updated_at ON public.pending_checkout;
CREATE TRIGGER set_pending_checkout_updated_at
    BEFORE UPDATE ON public.pending_checkout
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_subscriptions_updated_at ON public.subscriptions;
CREATE TRIGGER set_subscriptions_updated_at
    BEFORE UPDATE ON public.subscriptions
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
