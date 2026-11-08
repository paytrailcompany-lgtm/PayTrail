-- ==============================================================================
-- PayTrail Subscriptions & Billing Migration (Phase 1)
-- 
-- Adds:
-- 1. billing_profiles: Creator tax & invoice billing details (RLS: own user)
-- 2. pending_checkout: Ephemeral checkout intent sessions
-- 3. subscriptions: Authoritative creator subscription lifecycle (RLS: own user read)
-- 4. email_log: Idempotent transactional email dispatch ledger
-- ==============================================================================

-- 1. BILLING PROFILES TABLE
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


-- 2. PENDING CHECKOUT SESSIONS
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


-- 3. SUBSCRIPTIONS TABLE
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


-- 4. EMAIL LOG (IDEMPOTENCY & AUDIT FOR RESEND DISPATCHES)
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

-- email_log is system/internal only: revoke from anon & authenticated
REVOKE ALL ON public.email_log FROM anon;
REVOKE ALL ON public.email_log FROM authenticated;


-- 5. TRIGGER FOR UPDATED_AT ON BILLING & SUBSCRIPTIONS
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
