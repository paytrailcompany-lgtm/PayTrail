-- ==============================================================================
-- PayTrail Database Migration 00001: Initial Schema & RLS Policies
-- Description: Core tables, constraints, indexes, triggers, and Row Level Security
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. HELPER FUNCTIONS
-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. PROFILES TABLE
-- Extends auth.users with creator profile, business information, tax, and payout details.
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    handle TEXT UNIQUE NOT NULL,
    business_name TEXT NOT NULL,
    pan TEXT NOT NULL,
    gstin TEXT,
    address TEXT NOT NULL,
    upi_id TEXT NOT NULL,
    bank_details JSONB,
    plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro')),
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_profiles_handle ON public.profiles(handle);
CREATE INDEX idx_profiles_onboarding ON public.profiles(onboarding_completed);

CREATE TRIGGER set_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Auto-provision profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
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
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        LOWER(SPLIT_PART(COALESCE(NEW.email, 'creator'), '@', 1) || '_' || SUBSTRING(REPLACE(NEW.id::text, '-', '') FROM 1 FOR 6)),
        COALESCE(NEW.raw_user_meta_data->>'business_name', ''),
        '',
        NULL,
        '',
        '',
        FALSE
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. BRANDS TABLE
-- Shared directory of brands. Readable by all authenticated users to allow shared intelligence.
CREATE TABLE public.brands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    website TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_brands_name ON public.brands(LOWER(name));
CREATE INDEX idx_brands_category ON public.brands(category);

CREATE TRIGGER set_brands_updated_at
    BEFORE UPDATE ON public.brands
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 5. CONTACTS TABLE
-- Contact persons at brands (marketing manager, finance/accounts, agency contact).
CREATE TABLE public.contacts (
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

CREATE INDEX idx_contacts_user_id ON public.contacts(user_id);
CREATE INDEX idx_contacts_brand_id ON public.contacts(brand_id);
CREATE INDEX idx_contacts_role ON public.contacts(role);

CREATE TRIGGER set_contacts_updated_at
    BEFORE UPDATE ON public.contacts
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 6. DEALS TABLE
-- Commercial deals agreed between a creator and a brand.
-- Money is stored strictly in paise (1 INR = 100 paise) as 64-bit integer.
CREATE TABLE public.deals (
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

CREATE INDEX idx_deals_user_id ON public.deals(user_id);
CREATE INDEX idx_deals_brand_id ON public.deals(brand_id);
CREATE INDEX idx_deals_status ON public.deals(status);
CREATE INDEX idx_deals_deal_date ON public.deals(deal_date);

CREATE TRIGGER set_deals_updated_at
    BEFORE UPDATE ON public.deals
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 7. MILESTONES TABLE
-- Granular payout stages for a deal (Advance, On-Posting, On-Completion, Custom).
CREATE TABLE public.milestones (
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

CREATE INDEX idx_milestones_deal_id ON public.milestones(deal_id);
CREATE INDEX idx_milestones_due_date ON public.milestones(due_date);
CREATE INDEX idx_milestones_status ON public.milestones(status);

CREATE TRIGGER set_milestones_updated_at
    BEFORE UPDATE ON public.milestones
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 8. INVOICES TABLE
-- GST-compliant tax invoices linked to a deal and optionally a specific milestone.
CREATE TABLE public.invoices (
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

CREATE INDEX idx_invoices_user_id ON public.invoices(user_id);
CREATE INDEX idx_invoices_deal_id ON public.invoices(deal_id);
CREATE INDEX idx_invoices_milestone_id ON public.invoices(milestone_id);
CREATE INDEX idx_invoices_due_date ON public.invoices(due_date);
CREATE INDEX idx_invoices_status ON public.invoices(status);

CREATE TRIGGER set_invoices_updated_at
    BEFORE UPDATE ON public.invoices
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 9. PAYMENTS TABLE
-- Ledger of payments received towards milestones.
CREATE TABLE public.payments (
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

CREATE INDEX idx_payments_user_id ON public.payments(user_id);
CREATE INDEX idx_payments_milestone_id ON public.payments(milestone_id);
CREATE INDEX idx_payments_paid_on ON public.payments(paid_on);

CREATE TRIGGER set_payments_updated_at
    BEFORE UPDATE ON public.payments
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 10. REMINDER_RULES TABLE
-- User-defined automation schedules for follow-ups (e.g., -3 days, 0 days, +3 days).
CREATE TABLE public.reminder_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_reminder_rules_user_id ON public.reminder_rules(user_id);

CREATE TRIGGER set_reminder_rules_updated_at
    BEFORE UPDATE ON public.reminder_rules
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 11. REMINDERS TABLE
-- Concrete queue of scheduled, sent, and failed reminder emails.
CREATE TABLE public.reminders (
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

CREATE INDEX idx_reminders_user_id ON public.reminders(user_id);
CREATE INDEX idx_reminders_milestone_id ON public.reminders(milestone_id);
CREATE INDEX idx_reminders_status ON public.reminders(status);
CREATE INDEX idx_reminders_scheduled_for ON public.reminders(scheduled_for);

CREATE TRIGGER set_reminders_updated_at
    BEFORE UPDATE ON public.reminders
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 12. BRAND_REPORTS TABLE
-- Anonymizable records of brand payment reliability (days late, disputes, chase intensity).
CREATE TABLE public.brand_reports (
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

CREATE INDEX idx_brand_reports_brand_id ON public.brand_reports(brand_id);
CREATE INDEX idx_brand_reports_user_id ON public.brand_reports(user_id);

CREATE TRIGGER set_brand_reports_updated_at
    BEFORE UPDATE ON public.brand_reports
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();


-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- Enable RLS on all 10 tables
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

-- ------------------------------------------------------------------------------
-- PROFILES POLICIES
-- 1. Users can view their own profile.
-- 2. Users can update their own profile.
-- 3. Users can insert their own profile during initial registration.
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can read own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- ------------------------------------------------------------------------------
-- BRANDS POLICIES
-- 1. All authenticated users can read brands (shared industry directory).
-- 2. Any authenticated user can add a new brand.
-- 3. Only the user who registered a brand can update it.
-- ------------------------------------------------------------------------------
CREATE POLICY "Authenticated users can read brands"
    ON public.brands FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Authenticated users can insert brands"
    ON public.brands FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = created_by OR created_by IS NULL);

CREATE POLICY "Creators can update brands they created"
    ON public.brands FOR UPDATE
    TO authenticated
    USING (auth.uid() = created_by)
    WITH CHECK (auth.uid() = created_by);

-- ------------------------------------------------------------------------------
-- CONTACTS POLICIES
-- Strict isolation: users only see and manage their own contact book.
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can manage own contacts"
    ON public.contacts FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- DEALS POLICIES
-- Creators can only read, create, update, and delete their own commercial deals.
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can manage own deals"
    ON public.deals FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- MILESTONES POLICIES
-- Milestones are nested under deals; access is governed by ownership of the deal.
-- ------------------------------------------------------------------------------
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
-- INVOICES POLICIES
-- Invoices belong directly to the user_id; users have full control of their own.
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can manage own invoices"
    ON public.invoices FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- PAYMENTS POLICIES
-- Payment logs belong to user_id; strictly isolated to the authenticated user.
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can manage own payments"
    ON public.payments FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- REMINDER RULES POLICIES
-- User-specific reminder cadences and defaults.
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can manage own reminder rules"
    ON public.reminder_rules FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- REMINDERS POLICIES
-- Actual reminder queue items belong to user_id.
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can manage own reminders"
    ON public.reminders FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- BRAND REPORTS POLICIES
-- Creators submit reliability reports for deals they completed.
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can manage own brand reports"
    ON public.brand_reports FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

