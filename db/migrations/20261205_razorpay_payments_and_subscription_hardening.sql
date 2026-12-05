-- ==============================================================================
-- PayTrail Razorpay Integration: Subscription Payments Ledger & Lifecycle Hardening
-- Non-destructive migration (preserves existing deal milestone public.payments table):
-- 1. Creates public.subscription_payments table with RLS (users read own records; writes via service role only)
-- 2. Adds razorpay_plan_id & paused_at to public.subscriptions and extends status check for paused
-- 3. Adds razorpay_payment_id & razorpay_order_id to public.pending_checkout
-- ==============================================================================

-- 1. SUBSCRIPTION PAYMENTS LEDGER TABLE
CREATE TABLE IF NOT EXISTS public.subscription_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    razorpay_payment_id TEXT NOT NULL UNIQUE,
    razorpay_order_id TEXT,
    razorpay_subscription_id TEXT,
    plan_id TEXT,
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    payment_status TEXT NOT NULL CHECK (payment_status IN ('created', 'authorized', 'captured', 'failed', 'refunded')),
    subscription_status TEXT,
    billing_interval TEXT CHECK (billing_interval IN ('monthly', 'yearly') OR billing_interval IS NULL),
    webhook_event_id TEXT,
    paid_at TIMESTAMPTZ,
    refunded_at TIMESTAMPTZ,
    error_description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_subscription_payments_user_created ON public.subscription_payments(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscription_payments_rzp_payment_id ON public.subscription_payments(razorpay_payment_id);
CREATE INDEX IF NOT EXISTS idx_subscription_payments_rzp_subscription_id ON public.subscription_payments(razorpay_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscription_payments_rzp_order_id ON public.subscription_payments(razorpay_order_id);

ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.subscription_payments FROM anon;

DROP POLICY IF EXISTS "Users can read own subscription payments" ON public.subscription_payments;
CREATE POLICY "Users can read own subscription payments"
    ON public.subscription_payments FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS set_subscription_payments_updated_at ON public.subscription_payments;
CREATE TRIGGER set_subscription_payments_updated_at
    BEFORE UPDATE ON public.subscription_payments
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. EXTEND SUBSCRIPTIONS TABLE NON-DESTRUCTIVELY
ALTER TABLE public.subscriptions
    ADD COLUMN IF NOT EXISTS razorpay_plan_id TEXT,
    ADD COLUMN IF NOT EXISTS paused_at TIMESTAMPTZ;

ALTER TABLE public.subscriptions
    DROP CONSTRAINT IF EXISTS subscriptions_status_check;

ALTER TABLE public.subscriptions
    ADD CONSTRAINT subscriptions_status_check
    CHECK (status IN ('created', 'authenticated', 'active', 'pending', 'halted', 'paused', 'cancelled', 'completed', 'expired'));

-- 3. EXTEND PENDING CHECKOUT TABLE NON-DESTRUCTIVELY
ALTER TABLE public.pending_checkout
    ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT,
    ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT;
