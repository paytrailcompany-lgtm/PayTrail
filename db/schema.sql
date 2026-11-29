-- ==============================================================================
-- PayTrail Database & Authentication Schema
-- Project Dashboard: https://supabase.com/dashboard/project/vtanunddnletdcemnxya
-- SQL Editor: https://supabase.com/dashboard/project/vtanunddnletdcemnxya/sql/new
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
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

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
    plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'basic', 'pro', 'intermediate')),
    preferred_locale TEXT NOT NULL DEFAULT 'en' CHECK (preferred_locale IN ('en', 'hi', 'hi-en')),
    theme_preference TEXT NOT NULL DEFAULT 'system' CHECK (theme_preference IN ('system', 'light', 'dark')),
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    is_frozen BOOLEAN NOT NULL DEFAULT FALSE,
    frozen_reason TEXT DEFAULT NULL,
    frozen_at TIMESTAMPTZ DEFAULT NULL,
    whatsapp_number_encrypted TEXT,
    whatsapp_number_hash TEXT,
    whatsapp_verified_at TIMESTAMPTZ,
    whatsapp_consent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_profiles_handle ON public.profiles(handle);
CREATE INDEX IF NOT EXISTS idx_profiles_onboarding ON public.profiles(onboarding_completed);
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_whatsapp_number_hash
    ON public.profiles(whatsapp_number_hash)
    WHERE whatsapp_number_hash IS NOT NULL;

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

-- Bind trigger to auth.users (wrapped defensively for Supabase permission isolation)
DO $$
BEGIN
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
    CREATE TRIGGER on_auth_user_created
        AFTER INSERT ON auth.users
        FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Trigger on auth.users deferred or skipped: %', SQLERRM;
END;
$$;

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
    whatsapp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    reminder_channel TEXT NOT NULL DEFAULT 'email' CHECK (reminder_channel IN ('email', 'whatsapp', 'email_whatsapp')),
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
    payment_claim JSONB,
    brand_approval_status TEXT DEFAULT 'pending' CHECK (brand_approval_status IN ('pending', 'approved', 'changes_requested', 'disputed', 'payment_claimed', 'paid')),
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
    ip_address TEXT, -- DEPRECATED [DPDP-Minimisation]: Raw IP storage deprecated in favor of salted HMAC-SHA256 ip_hash. Column drop scheduled Q1 2027.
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
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF (OLD.plan IS DISTINCT FROM NEW.plan) AND (auth.role() = 'authenticated') THEN
        RAISE EXCEPTION 'Unauthorized: Creator tier plan modifications require verified billing confirmation via service role.';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_unauthorized_plan_update ON public.profiles;
CREATE TRIGGER trg_prevent_unauthorized_plan_update
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.prevent_unauthorized_plan_update();

-- ==============================================================================
-- 13.1. SINGLE-OWNER IDENTITY TABLE & AUTHORITATIVE FUNCTION
-- Enforces an immutable single-owner model (exactly one admin: the platform owner).
-- Singleton design: is_singleton boolean PK constrained strictly to TRUE.
-- Direct table access is completely revoked from anon, authenticated, and service_role.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.owner_identity (
    is_singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (is_singleton = TRUE),
    owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Revoke all table permissions from all roles (can ONLY be manipulated in Supabase SQL editor by postgres)
REVOKE ALL ON TABLE public.owner_identity FROM anon, authenticated, service_role, PUBLIC;

-- Enable and force Row-Level Security with default deny
ALTER TABLE public.owner_identity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_identity FORCE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- ONE-TIME OWNER IDENTITY PROVISIONING:
-- Once you sign up in Supabase Authentication, run this one-time query in SQL editor:
--
-- INSERT INTO public.owner_identity (is_singleton, owner_user_id)
-- VALUES (TRUE, 'YOUR_SUPABASE_USER_UUID_HERE')
-- ON CONFLICT (is_singleton) DO UPDATE
-- SET owner_user_id = EXCLUDED.owner_user_id, updated_at = now();
-- ------------------------------------------------------------------------------

-- is_owner(): SECURITY DEFINER function with fixed search_path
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

REVOKE ALL ON FUNCTION public.is_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;

DROP TRIGGER IF EXISTS set_owner_identity_updated_at ON public.owner_identity;
CREATE TRIGGER set_owner_identity_updated_at
    BEFORE UPDATE ON public.owner_identity
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Audit log immutability trigger & controlled DPDP anonymization function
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

CREATE OR REPLACE FUNCTION public.anonymize_audit_log_user(target_user_id UUID)
RETURNS VOID AS $$
BEGIN
    PERFORM set_config('app.allow_audit_anonymize', 'on', true);

    UPDATE public.audit_log
    SET
        user_id = NULL,
        entity_id = CASE WHEN entity_id = target_user_id::text THEN '[REDACTED_USER_ID]' ELSE entity_id END,
        ip_address = '0.0.0.0',
        user_agent = '[REDACTED]',
        metadata = jsonb_build_object('anonymized', true, 'anonymized_at', now())
    WHERE user_id = target_user_id;

    PERFORM set_config('app.allow_audit_anonymize', 'off', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.anonymize_audit_log_user(UUID) FROM PUBLIC, anon, authenticated;

-- ==============================================================================
-- 13.2. ADMIN SETTINGS & PLATFORM KILL SWITCHES TABLE (SINGLETON)
-- ==============================================================================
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

INSERT INTO public.admin_settings (is_singleton)
VALUES (TRUE)
ON CONFLICT (is_singleton) DO NOTHING;

DROP TRIGGER IF EXISTS set_admin_settings_updated_at ON public.admin_settings;
CREATE TRIGGER set_admin_settings_updated_at
    BEFORE UPDATE ON public.admin_settings
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Admin blocked attempts ledger
CREATE TABLE IF NOT EXISTS public.admin_blocked_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address TEXT NOT NULL, -- DEPRECATED [DPDP-Minimisation]: Raw IP storage deprecated in favor of salted HMAC-SHA256 ip_hash with 90-day retention cutoff.
    attempt_type TEXT NOT NULL DEFAULT 'unauthorized_route',
    path TEXT NOT NULL,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_admin_blocked_attempts_created ON public.admin_blocked_attempts(created_at);
CREATE INDEX IF NOT EXISTS idx_admin_blocked_attempts_ip ON public.admin_blocked_attempts(ip_address, created_at);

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
    WITH CHECK (auth.uid() = user_id AND user_id IS NOT NULL);

-- Explicitly NO UPDATE policy and NO DELETE policy created for audit_log.

-- ------------------------------------------------------------------------------
-- ADMIN SETTINGS & BLOCKED ATTEMPTS POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_blocked_attempts ENABLE ROW LEVEL SECURITY;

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

DROP POLICY IF EXISTS "Only verified owner can read blocked attempts" ON public.admin_blocked_attempts;
CREATE POLICY "Only verified owner can read blocked attempts"
    ON public.admin_blocked_attempts FOR SELECT
    TO authenticated
    USING (public.is_owner() = TRUE);

DROP POLICY IF EXISTS "Service role can insert blocked attempts" ON public.admin_blocked_attempts;
REVOKE INSERT, UPDATE, DELETE ON public.admin_blocked_attempts FROM anon, authenticated;
CREATE POLICY "Service role can insert blocked attempts"
    ON public.admin_blocked_attempts FOR INSERT
    TO service_role
    WITH CHECK (TRUE);


-- ==============================================================================
-- 15. PUBLIC PRIVILEGES & FUNCTION SECURITY DEFAULTS
-- All PayTrail tables enforce strict Row Level Security (RLS) policies.
-- Prevent automatic execution privileges for anonymous callers on future functions.
-- ==============================================================================
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon;
REVOKE SELECT ON public.brands FROM anon;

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
DO $$
BEGIN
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
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Storage bucket initialization skipped or handled via dashboard: %', SQLERRM;
END;
$$;

-- Storage Policies: Isolated by Top-Level Folder = User ID
-- Note: Do NOT execute "ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY" as it is already enabled and owned by supabase_storage_admin.
DO $$
BEGIN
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
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Storage policies setup skipped: %', SQLERRM;
END;
$$;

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
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role' AND auth.uid() IS DISTINCT FROM target_user_id THEN
        RAISE EXCEPTION 'Unauthorized: Only service_role or the account owner may deactivate this account.';
    END IF;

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
        notes = '[Account closed by creator]',
        updated_at = now()
    WHERE user_id = target_user_id AND status = 'draft';
END;
$$;

REVOKE ALL ON FUNCTION public.anonymize_and_deactivate_creator_account(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.anonymize_and_deactivate_creator_account(UUID) TO service_role;

-- ==============================================================================
-- 18. VIRAL CONTENT STUDIO (PHASE 8)
-- Playbook guides, hook library, creator folders, saved items, AI generation logs,
-- and concurrency-safe atomic monthly usage quota tracking.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.studio_guides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    topic TEXT NOT NULL DEFAULT 'hooks',
    summary TEXT NOT NULL,
    body TEXT NOT NULL,
    read_time_mins INT NOT NULL DEFAULT 5,
    tier_required TEXT NOT NULL DEFAULT 'free' CHECK (tier_required IN ('free', 'basic', 'pro')),
    sort_order INT NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_guides_slug ON public.studio_guides(slug);
CREATE INDEX IF NOT EXISTS idx_studio_guides_topic ON public.studio_guides(topic);
CREATE INDEX IF NOT EXISTS idx_studio_guides_status ON public.studio_guides(status);
CREATE INDEX IF NOT EXISTS idx_studio_guides_tier ON public.studio_guides(tier_required);
CREATE INDEX IF NOT EXISTS idx_studio_guides_fts ON public.studio_guides 
    USING gin(to_tsvector('english', title || ' ' || summary));

CREATE TABLE IF NOT EXISTS public.studio_hooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hook_key TEXT UNIQUE,
    text TEXT NOT NULL,
    is_template BOOLEAN NOT NULL DEFAULT false,
    niche TEXT NOT NULL DEFAULT 'general' CHECK (niche IN ('tech', 'finance', 'lifestyle', 'career', 'fitness', 'general')),
    platform TEXT NOT NULL DEFAULT 'all' CHECK (platform IN ('reels', 'shorts', 'youtube', 'x', 'all')),
    goal TEXT NOT NULL DEFAULT 'views' CHECK (goal IN ('views', 'followers', 'sales', 'engagement')),
    style TEXT NOT NULL DEFAULT 'bold_claim' CHECK (style IN ('question', 'bold_claim', 'story', 'curiosity_gap', 'contrarian')),
    tier_required TEXT NOT NULL DEFAULT 'free' CHECK (tier_required IN ('free', 'basic', 'pro')),
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_hooks_niche ON public.studio_hooks(niche);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_platform ON public.studio_hooks(platform);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_goal ON public.studio_hooks(goal);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_style ON public.studio_hooks(style);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_tier ON public.studio_hooks(tier_required);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_status ON public.studio_hooks(status);
CREATE INDEX IF NOT EXISTS idx_studio_hooks_fts ON public.studio_hooks 
    USING gin(to_tsvector('english', text));

-- ==============================================================================
-- 18.1 SUPPORT INQUIRIES (PHASE 4 ADMIN REDESIGN)
-- Read-only customer inquiries with owner email reply dispatch.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.support_inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'replied', 'closed')),
    reply_notes TEXT,
    replied_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_support_inquiries_status ON public.support_inquiries(status);
CREATE INDEX IF NOT EXISTS idx_support_inquiries_email ON public.support_inquiries(email);

CREATE TABLE IF NOT EXISTS public.studio_folders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE(user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_studio_folders_user ON public.studio_folders(user_id);

CREATE TABLE IF NOT EXISTS public.studio_saved_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('hook', 'idea', 'caption', 'hashtag')),
    title TEXT NOT NULL DEFAULT '',
    content JSONB NOT NULL,
    folder_id UUID REFERENCES public.studio_folders(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_saved_user ON public.studio_saved_items(user_id);
CREATE INDEX IF NOT EXISTS idx_studio_saved_type ON public.studio_saved_items(type);
CREATE INDEX IF NOT EXISTS idx_studio_saved_folder ON public.studio_saved_items(folder_id);

CREATE TABLE IF NOT EXISTS public.studio_generations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    tool TEXT NOT NULL CHECK (tool IN ('ideas', 'captions', 'hashtags')),
    input JSONB NOT NULL,
    output JSONB NOT NULL,
    prompt_tokens INT DEFAULT 0,
    completion_tokens INT DEFAULT 0,
    estimated_cost_inr NUMERIC(10, 4) DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_studio_generations_user ON public.studio_generations(user_id);
CREATE INDEX IF NOT EXISTS idx_studio_generations_tool ON public.studio_generations(tool);

CREATE TABLE IF NOT EXISTS public.studio_usage_counters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    feature TEXT NOT NULL CHECK (feature IN ('captions', 'hashtags', 'ideas')),
    period_start DATE NOT NULL,
    count INT NOT NULL DEFAULT 0,
    UNIQUE(user_id, feature, period_start)
);

CREATE INDEX IF NOT EXISTS idx_studio_usage_lookup ON public.studio_usage_counters(user_id, feature, period_start);

CREATE OR REPLACE FUNCTION public.increment_studio_usage(
    p_user_id UUID,
    p_feature TEXT,
    p_period_start DATE,
    p_max_allowed INT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_current INT;
    v_new INT;
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role' AND auth.uid() IS DISTINCT FROM p_user_id THEN
        RAISE EXCEPTION 'Unauthorized: Cannot modify another user studio usage quota.';
    END IF;

    SELECT count INTO v_current
    FROM public.studio_usage_counters
    WHERE user_id = p_user_id AND feature = p_feature AND period_start = p_period_start
    FOR UPDATE;

    IF v_current IS NULL THEN
        INSERT INTO public.studio_usage_counters (user_id, feature, period_start, count)
        VALUES (p_user_id, p_feature, p_period_start, 1);
        RETURN jsonb_build_object('success', true, 'remaining', p_max_allowed - 1, 'used', 1);
    ELSIF v_current >= p_max_allowed THEN
        RETURN jsonb_build_object('success', false, 'remaining', 0, 'used', v_current);
    ELSE
        UPDATE public.studio_usage_counters
        SET count = count + 1
        WHERE user_id = p_user_id AND feature = p_feature AND period_start = p_period_start
        RETURNING count INTO v_new;
        RETURN jsonb_build_object('success', true, 'remaining', p_max_allowed - v_new, 'used', v_new);
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_studio_usage(UUID, TEXT, DATE, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_studio_usage(UUID, TEXT, DATE, INT) TO service_role;

-- Automatic updated_at triggers for studio & support tables
DROP TRIGGER IF EXISTS set_studio_guides_updated_at ON public.studio_guides;
CREATE TRIGGER set_studio_guides_updated_at
    BEFORE UPDATE ON public.studio_guides
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_studio_hooks_updated_at ON public.studio_hooks;
CREATE TRIGGER set_studio_hooks_updated_at
    BEFORE UPDATE ON public.studio_hooks
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_support_inquiries_updated_at ON public.support_inquiries;
CREATE TRIGGER set_support_inquiries_updated_at
    BEFORE UPDATE ON public.support_inquiries
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable RLS across all Section 18 tables
ALTER TABLE public.studio_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_hooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_saved_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_usage_counters ENABLE ROW LEVEL SECURITY;

-- Viral Studio Guides Policies (Owner can mutate, creators can read published)
DROP POLICY IF EXISTS "Anyone can read published guides" ON public.studio_guides;
DROP POLICY IF EXISTS "studio_guides_read" ON public.studio_guides;
CREATE POLICY "Anyone can read published guides"
    ON public.studio_guides FOR SELECT
    TO authenticated
    USING (status = 'published' OR public.is_owner() = TRUE);

DROP POLICY IF EXISTS "Only owner can mutate guides" ON public.studio_guides;
CREATE POLICY "Only owner can mutate guides"
    ON public.studio_guides FOR ALL
    TO authenticated
    USING (public.is_owner() = TRUE)
    WITH CHECK (public.is_owner() = TRUE);

-- Viral Studio Hooks Policies (Owner can mutate, creators can read published)
DROP POLICY IF EXISTS "Anyone can read published hooks" ON public.studio_hooks;
DROP POLICY IF EXISTS "studio_hooks_read" ON public.studio_hooks;
CREATE POLICY "Anyone can read published hooks"
    ON public.studio_hooks FOR SELECT
    TO authenticated
    USING (status = 'published' OR public.is_owner() = TRUE);

DROP POLICY IF EXISTS "Only owner can mutate hooks" ON public.studio_hooks;
CREATE POLICY "Only owner can mutate hooks"
    ON public.studio_hooks FOR ALL
    TO authenticated
    USING (public.is_owner() = TRUE)
    WITH CHECK (public.is_owner() = TRUE);

-- Support Inquiries Policies (Owner manages all, users can insert inquiries)
DROP POLICY IF EXISTS "Owner can manage all support inquiries" ON public.support_inquiries;
CREATE POLICY "Owner can manage all support inquiries"
    ON public.support_inquiries FOR ALL
    TO authenticated
    USING (public.is_owner() = TRUE)
    WITH CHECK (public.is_owner() = TRUE);

DROP POLICY IF EXISTS "Creators and visitors can insert support inquiries" ON public.support_inquiries;
DROP POLICY IF EXISTS "Creators can insert own support inquiries" ON public.support_inquiries;
REVOKE INSERT ON public.support_inquiries FROM anon;
CREATE POLICY "Creators can insert own support inquiries"
    ON public.support_inquiries FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id AND user_id IS NOT NULL);

DROP POLICY IF EXISTS "studio_folders_user_isolation" ON public.studio_folders;
CREATE POLICY "studio_folders_user_isolation" ON public.studio_folders
    FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "studio_saved_items_user_isolation" ON public.studio_saved_items;
CREATE POLICY "studio_saved_items_user_isolation" ON public.studio_saved_items
    FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "studio_generations_user_isolation" ON public.studio_generations;
CREATE POLICY "studio_generations_user_isolation" ON public.studio_generations
    FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "studio_usage_counters_user_isolation" ON public.studio_usage_counters;
CREATE POLICY "studio_usage_counters_user_isolation" ON public.studio_usage_counters
    FOR SELECT TO authenticated USING (user_id = auth.uid());

-- ==============================================================================
-- 19. CREATOR "GET PAID" PUBLIC LINK PAGES (PHASE 10)
-- Public portfolio, rate card, UPI QR display toggle, and abuse reporting.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.creator_link_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    handle TEXT NOT NULL UNIQUE,
    is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    display_name TEXT NOT NULL,
    bio TEXT,
    avatar_url TEXT,
    upi_id TEXT,
    show_upi BOOLEAN NOT NULL DEFAULT TRUE,
    rate_card JSONB NOT NULL DEFAULT '[]'::jsonb,
    noindex BOOLEAN NOT NULL DEFAULT FALSE,
    hide_branding BOOLEAN NOT NULL DEFAULT FALSE,
    view_count INTEGER NOT NULL DEFAULT 0,
    moderation_flagged BOOLEAN NOT NULL DEFAULT FALSE,
    moderation_reason TEXT DEFAULT NULL,
    moderated_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_creator_link_pages_handle ON public.creator_link_pages(handle);
CREATE INDEX IF NOT EXISTS idx_creator_link_pages_user_id ON public.creator_link_pages(user_id);
CREATE INDEX IF NOT EXISTS idx_creator_link_pages_enabled ON public.creator_link_pages(is_enabled);

DROP TRIGGER IF EXISTS set_creator_link_pages_updated_at ON public.creator_link_pages;
CREATE TRIGGER set_creator_link_pages_updated_at
    BEFORE UPDATE ON public.creator_link_pages
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.link_page_abuse_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    handle TEXT NOT NULL,
    reason TEXT NOT NULL,
    details TEXT,
    reporter_ip_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_link_page_abuse_reports_handle ON public.link_page_abuse_reports(handle);

CREATE OR REPLACE FUNCTION public.increment_link_page_views(p_handle TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    UPDATE public.creator_link_pages
    SET view_count = view_count + 1
    WHERE handle = lower(trim(p_handle)) AND is_enabled = TRUE;
END;
$$;

ALTER TABLE public.creator_link_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.link_page_abuse_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active creator link pages" ON public.creator_link_pages;
REVOKE SELECT ON public.creator_link_pages FROM anon;

DROP POLICY IF EXISTS "Users can manage own link page" ON public.creator_link_pages;
CREATE POLICY "Users can manage own link page"
    ON public.creator_link_pages FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone can submit abuse reports" ON public.link_page_abuse_reports;
REVOKE INSERT ON public.link_page_abuse_reports FROM anon, authenticated;

DROP POLICY IF EXISTS "Service role can view abuse reports" ON public.link_page_abuse_reports;
CREATE POLICY "Service role can view abuse reports"
    ON public.link_page_abuse_reports FOR SELECT
    TO service_role
    USING (TRUE);

REVOKE ALL ON FUNCTION public.increment_link_page_views(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_link_page_views(TEXT) TO service_role;

-- ==============================================================================
-- 20. WHATSAPP VOICE-NOTE DEAL LOGGING (PHASE 11)
-- Creator verified phone links and interactive deal session parsing.
-- ==============================================================================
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

DROP TRIGGER IF EXISTS set_creator_whatsapp_accounts_updated_at ON public.creator_whatsapp_accounts;
CREATE TRIGGER set_creator_whatsapp_accounts_updated_at
    BEFORE UPDATE ON public.creator_whatsapp_accounts
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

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

ALTER TABLE public.creator_whatsapp_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_deal_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators can manage their own WhatsApp account" ON public.creator_whatsapp_accounts;
CREATE POLICY "Creators can manage their own WhatsApp account"
    ON public.creator_whatsapp_accounts FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role has full access to creator_whatsapp_accounts" ON public.creator_whatsapp_accounts;
CREATE POLICY "Service role has full access to creator_whatsapp_accounts"
    ON public.creator_whatsapp_accounts FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Creators can view their own WhatsApp deal sessions" ON public.whatsapp_deal_sessions;
CREATE POLICY "Creators can view their own WhatsApp deal sessions"
    ON public.whatsapp_deal_sessions FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role has full access to whatsapp_deal_sessions" ON public.whatsapp_deal_sessions;
CREATE POLICY "Service role has full access to whatsapp_deal_sessions"
    ON public.whatsapp_deal_sessions FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

-- ==============================================================================
-- 21. BRAND APPROVAL PORTAL & PAYMENT CLAIMS (PHASE 13)
-- Tokenized brand review portal, dispute management, and forensic audit activity logs.
-- ==============================================================================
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

ALTER TABLE public.invoice_portal_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_portal_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators can manage their invoice portal tokens" ON public.invoice_portal_tokens;
CREATE POLICY "Creators can manage their invoice portal tokens"
    ON public.invoice_portal_tokens FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role full access to invoice_portal_tokens" ON public.invoice_portal_tokens;
CREATE POLICY "Service role full access to invoice_portal_tokens"
    ON public.invoice_portal_tokens FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Creators can view activities on their invoices" ON public.invoice_portal_activities;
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

DROP POLICY IF EXISTS "Service role full access to invoice_portal_activities" ON public.invoice_portal_activities;
CREATE POLICY "Service role full access to invoice_portal_activities"
    ON public.invoice_portal_activities FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

-- ==============================================================================
-- 22. OFFICIAL META WHATSAPP BUSINESS INTEGRATION (PHASE 14)
-- Creator WABA connections, AES-256 encrypted tokens, approved template registry,
-- and automated reminder delivery audit logs.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.creator_waba_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    waba_id TEXT NOT NULL,
    phone_number_id TEXT NOT NULL,
    phone_number TEXT NOT NULL,
    business_name TEXT NOT NULL,
    encrypted_access_token TEXT NOT NULL,
    connection_status TEXT NOT NULL DEFAULT 'connected' CHECK (
        connection_status IN (
            'connected',
            'disconnected',
            'expired',
            'reauth_required',
            'pending_verification'
        )
    ),
    quality_rating TEXT DEFAULT 'GREEN',
    verified_name TEXT,
    code_verification_status TEXT DEFAULT 'VERIFIED',
    settings JSONB NOT NULL DEFAULT '{
        "auto_send": true,
        "fallback_to_email": true,
        "quiet_hours_start": "20:00",
        "quiet_hours_end": "09:00"
    }'::jsonb,
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_waba_connections_user_id ON public.creator_waba_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_waba_connections_status ON public.creator_waba_connections(connection_status);

DROP TRIGGER IF EXISTS set_creator_waba_connections_updated_at ON public.creator_waba_connections;
CREATE TRIGGER set_creator_waba_connections_updated_at
    BEFORE UPDATE ON public.creator_waba_connections
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.waba_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    waba_id TEXT NOT NULL,
    template_name TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'en',
    category TEXT NOT NULL DEFAULT 'UTILITY',
    status TEXT NOT NULL DEFAULT 'APPROVED' CHECK (
        status IN ('APPROVED', 'PENDING', 'REJECTED', 'PAUSED')
    ),
    body_text TEXT NOT NULL,
    variables_schema JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE(user_id, template_name, language)
);

CREATE INDEX IF NOT EXISTS idx_waba_templates_user_id ON public.waba_templates(user_id);
CREATE INDEX IF NOT EXISTS idx_waba_templates_status ON public.waba_templates(status);

CREATE TABLE IF NOT EXISTS public.whatsapp_reminder_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
    milestone_id UUID NOT NULL REFERENCES public.milestones(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
    meta_message_id TEXT UNIQUE,
    recipient_phone TEXT NOT NULL,
    recipient_name TEXT,
    brand_name TEXT,
    template_name TEXT NOT NULL,
    idempotency_key TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL CHECK (
        status IN (
            'scheduled',
            'queued',
            'sent',
            'delivered',
            'read',
            'failed',
            'cancelled'
        )
    ),
    error_message TEXT,
    retry_count INT NOT NULL DEFAULT 0,
    scheduled_for DATE NOT NULL,
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    connection_id UUID REFERENCES public.whatsapp_connections(id) ON DELETE SET NULL,
    cost_type TEXT NOT NULL DEFAULT 'creator_direct' CHECK (cost_type IN ('creator_direct', 'platform')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_user_id ON public.whatsapp_reminder_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_deal_id ON public.whatsapp_reminder_logs(deal_id);
CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_milestone_id ON public.whatsapp_reminder_logs(milestone_id);
CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_status ON public.whatsapp_reminder_logs(status);
CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_idempotency ON public.whatsapp_reminder_logs(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_meta_id ON public.whatsapp_reminder_logs(meta_message_id);

DROP TRIGGER IF EXISTS set_whatsapp_reminder_logs_updated_at ON public.whatsapp_reminder_logs;
CREATE TRIGGER set_whatsapp_reminder_logs_updated_at
    BEFORE UPDATE ON public.whatsapp_reminder_logs
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.creator_waba_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waba_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_reminder_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators can manage their own WABA connection" ON public.creator_waba_connections;
CREATE POLICY "Creators can manage their own WABA connection"
    ON public.creator_waba_connections FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role full access to creator_waba_connections" ON public.creator_waba_connections;
CREATE POLICY "Service role full access to creator_waba_connections"
    ON public.creator_waba_connections FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Creators can manage their own templates" ON public.waba_templates;
CREATE POLICY "Creators can manage their own templates"
    ON public.waba_templates FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role full access to waba_templates" ON public.waba_templates;
CREATE POLICY "Service role full access to waba_templates"
    ON public.waba_templates FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Creators can view their own WhatsApp reminder logs" ON public.whatsapp_reminder_logs;
CREATE POLICY "Creators can view their own WhatsApp reminder logs"
    ON public.whatsapp_reminder_logs FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role full access to whatsapp_reminder_logs" ON public.whatsapp_reminder_logs;
CREATE POLICY "Service role full access to whatsapp_reminder_logs"
    ON public.whatsapp_reminder_logs FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);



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

-- ==============================================================================
-- 25. WHATSAPP NUMBER VERIFICATION & PROFILE LINKING (PHASE 15)
-- Safe cryptographic phone ownership verification via inbound WhatsApp message.
-- Decoupled from auth; cannot create sessions or log users in.
-- ==============================================================================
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

CREATE INDEX IF NOT EXISTS idx_whatsapp_verifications_user_id ON public.whatsapp_verifications(user_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_verifications_number_hash ON public.whatsapp_verifications(number_hash);
CREATE INDEX IF NOT EXISTS idx_whatsapp_verifications_code_hash ON public.whatsapp_verifications(code_hash);
CREATE INDEX IF NOT EXISTS idx_whatsapp_verifications_status ON public.whatsapp_verifications(status);

ALTER TABLE public.whatsapp_verifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.whatsapp_verifications FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.whatsapp_verifications FROM authenticated;
REVOKE SELECT ON public.whatsapp_verifications FROM authenticated;
GRANT SELECT (id, user_id, status, expires_at, attempts, created_at) ON public.whatsapp_verifications TO authenticated;

DROP POLICY IF EXISTS "Users can view their own whatsapp verification status" ON public.whatsapp_verifications;
CREATE POLICY "Users can view their own whatsapp verification status"
    ON public.whatsapp_verifications FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role full access to whatsapp_verifications" ON public.whatsapp_verifications;
CREATE POLICY "Service role full access to whatsapp_verifications"
    ON public.whatsapp_verifications FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);



-- ------------------------------------------------------------------------------
-- DPDP ACT 2023 & RULES 2025: POLICY VERSIONING & CONSENT RECORDS (Phase 1)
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

DROP POLICY IF EXISTS policy_versions_public_read ON public.policy_versions;
CREATE POLICY policy_versions_public_read
    ON public.policy_versions
    FOR SELECT
    USING (true);

CREATE TABLE IF NOT EXISTS public.user_policy_acceptances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    policy_version_id UUID NOT NULL REFERENCES public.policy_versions(id) ON DELETE RESTRICT,
    policy_type TEXT NOT NULL CHECK (policy_type IN ('privacy_notice', 'terms')),
    version TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'en',
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ip_hash TEXT,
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
    ip_hash TEXT,
    user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_consent_records_user_timeline
    ON public.consent_records(user_id, purpose, timestamp DESC);

ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS consent_records_user_read ON public.consent_records;
CREATE POLICY consent_records_user_read
    ON public.consent_records
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS consent_records_user_insert ON public.consent_records;
CREATE POLICY consent_records_user_insert
    ON public.consent_records
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS is_adult_confirmed BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS accepted_privacy_version TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS accepted_terms_version TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS last_reconsent_at TIMESTAMPTZ DEFAULT NULL;


-- ------------------------------------------------------------------------------
-- DPDP ACT 2023 & RULES 2025: PRIVACY CENTER & USER RIGHTS (Phase 2)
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
    retention_until DATE NOT NULL,
    legal_basis TEXT NOT NULL DEFAULT 'Income Tax Act 1961 Sec 44AA & CGST Act 2017 Sec 36',
    archived_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tax_archives_user ON public.statutory_tax_archives(user_id);
CREATE INDEX IF NOT EXISTS idx_tax_archives_retention ON public.statutory_tax_archives(retention_until);

ALTER TABLE public.statutory_tax_archives ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.statutory_tax_archives FROM anon, authenticated;

DROP POLICY IF EXISTS tax_archives_service_access ON public.statutory_tax_archives;
CREATE POLICY tax_archives_service_access
    ON public.statutory_tax_archives
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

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

-- ==============================================================================
-- 28. DPDP PHASE 3: THIRD-PARTY CONTACTS, OPT-OUT, AND SUPPRESSION
-- ==============================================================================
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS consent_warranty_confirmed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS consent_warranty_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS consent_notice_version TEXT DEFAULT '1.0.0',
  ADD COLUMN IF NOT EXISTS is_opted_out BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS opted_out_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS opt_out_reason TEXT,
  ADD COLUMN IF NOT EXISTS opt_out_channel TEXT;

CREATE INDEX IF NOT EXISTS idx_contacts_user_optout ON public.contacts(user_id, is_opted_out);
CREATE INDEX IF NOT EXISTS idx_contacts_email_optout ON public.contacts(email, is_opted_out);
CREATE INDEX IF NOT EXISTS idx_contacts_phone_optout ON public.contacts(phone, is_opted_out) WHERE phone IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.global_suppression_list (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier_hash TEXT NOT NULL UNIQUE,
  identifier_type TEXT NOT NULL CHECK (identifier_type IN ('email', 'phone')),
  reason TEXT NOT NULL CHECK (reason IN ('user_opt_out', 'third_party_request', 'hard_bounce', 'spam_complaint', 'legal_demand')),
  source TEXT NOT NULL CHECK (source IN ('email_unsubscribe', 'whatsapp_stop', 'data_request_portal', 'admin_suppression')),
  suppressed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_suppression_hash ON public.global_suppression_list(identifier_hash);

ALTER TABLE public.global_suppression_list ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Deny all public access to suppression list" ON public.global_suppression_list;
CREATE POLICY "Deny all public access to suppression list"
  ON public.global_suppression_list
  FOR ALL
  USING (false);

CREATE TABLE IF NOT EXISTS public.external_data_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number TEXT NOT NULL UNIQUE,
  request_type TEXT NOT NULL CHECK (request_type IN ('stop_contact', 'access', 'correction', 'erasure')),
  identifier_type TEXT NOT NULL CHECK (identifier_type IN ('email', 'phone')),
  identifier_hash TEXT NOT NULL,
  requester_masked TEXT NOT NULL,
  verification_token_hash TEXT,
  verification_expires_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (status IN ('pending_verification', 'verified', 'processing', 'completed', 'rejected')),
  details JSONB DEFAULT '{}'::jsonb,
  admin_notes TEXT,
  ip_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ext_requests_status ON public.external_data_requests(status);
CREATE INDEX IF NOT EXISTS idx_ext_requests_hash ON public.external_data_requests(identifier_hash);

ALTER TABLE public.external_data_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Deny direct client queries on external requests" ON public.external_data_requests;
CREATE POLICY "Deny direct client queries on external requests"
  ON public.external_data_requests
  FOR ALL
  USING (false);

-- ============================================================================
-- DPDP PHASE 4: PERSONAL DATA BREACH REGISTER & INCIDENT TRACKING (2026-11-28)
-- Supports DPDP Act 2023 Sec 8(6), DPDP Rules 2025, and CERT-In Cyber Directions
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.dpdp_breach_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_code text NOT NULL UNIQUE,
  title text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('SEV-1', 'SEV-2', 'SEV-3', 'SEV-4')),
  status text NOT NULL CHECK (status IN ('investigating', 'contained', 'resolved', 'closed')),
  detected_at timestamptz NOT NULL,
  contained_at timestamptz,
  affected_user_count integer DEFAULT 0,
  affected_data_categories text[] DEFAULT '{}',
  root_cause text,
  containment_actions text,
  dpbi_notified_at timestamptz,
  users_notified_at timestamptz,
  decisions text,
  draft_notification_template text,
  is_drill boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dpdp_breach_code ON public.dpdp_breach_incidents(incident_code);
CREATE INDEX IF NOT EXISTS idx_dpdp_breach_status ON public.dpdp_breach_incidents(status);
CREATE INDEX IF NOT EXISTS idx_dpdp_breach_severity ON public.dpdp_breach_incidents(severity);
CREATE INDEX IF NOT EXISTS idx_dpdp_breach_detected ON public.dpdp_breach_incidents(detected_at DESC);

ALTER TABLE public.dpdp_breach_incidents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Deny all client access to dpdp_breach_incidents" ON public.dpdp_breach_incidents;
CREATE POLICY "Deny all client access to dpdp_breach_incidents"
  ON public.dpdp_breach_incidents
  FOR ALL
  USING (false);

-- ==============================================================================
-- 23. BRING-YOUR-OWN WHATSAPP (BYO-WABA) CONNECTIONS & SECRETS TABLES
-- ==============================================================================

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

CREATE INDEX IF NOT EXISTS idx_whatsapp_connections_user_id 
    ON public.whatsapp_connections (user_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_whatsapp_connection_per_user 
    ON public.whatsapp_connections (user_id) 
    WHERE status != 'disconnected';

CREATE TRIGGER set_whatsapp_connections_updated_at
    BEFORE UPDATE ON public.whatsapp_connections
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.whatsapp_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own whatsapp connection"
    ON public.whatsapp_connections FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Service role full access on whatsapp_connections"
    ON public.whatsapp_connections FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

REVOKE INSERT, UPDATE, DELETE ON TABLE public.whatsapp_connections FROM authenticated, anon, public;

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

CREATE TRIGGER set_whatsapp_connection_secrets_updated_at
    BEFORE UPDATE ON public.whatsapp_connection_secrets
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.whatsapp_connection_secrets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.whatsapp_connection_secrets FROM anon, authenticated, public;
GRANT ALL ON TABLE public.whatsapp_connection_secrets TO service_role;

CREATE POLICY "Service role only access on whatsapp_connection_secrets"
    ON public.whatsapp_connection_secrets FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

