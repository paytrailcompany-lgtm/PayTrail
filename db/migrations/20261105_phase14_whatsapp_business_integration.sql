-- ==============================================================================
-- PayTrail Database Migration: Phase 14 - WhatsApp Business Integration
-- Enables creators to connect their own official Meta WABA accounts & automate reminders
-- ==============================================================================

-- 1. Creator WABA Connections Table (Stores encrypted access tokens, never plaintext)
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

CREATE TRIGGER set_creator_waba_connections_updated_at
    BEFORE UPDATE ON public.creator_waba_connections
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. WABA Approved Message Templates Registry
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

-- 3. WhatsApp Automated Reminder Logs (Audit & Delivery Tracking Ledger)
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
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_user_id ON public.whatsapp_reminder_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_milestone_id ON public.whatsapp_reminder_logs(milestone_id);
CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_meta_id ON public.whatsapp_reminder_logs(meta_message_id);
CREATE INDEX IF NOT EXISTS idx_wa_reminder_logs_status ON public.whatsapp_reminder_logs(status);

CREATE TRIGGER set_whatsapp_reminder_logs_updated_at
    BEFORE UPDATE ON public.whatsapp_reminder_logs
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 4. Extend milestones table with WhatsApp reminder controls
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'milestones'
          AND column_name = 'whatsapp_enabled'
    ) THEN
        ALTER TABLE public.milestones
        ADD COLUMN whatsapp_enabled BOOLEAN NOT NULL DEFAULT TRUE;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'milestones'
          AND column_name = 'reminder_channel'
    ) THEN
        ALTER TABLE public.milestones
        ADD COLUMN reminder_channel TEXT NOT NULL DEFAULT 'email_whatsapp'
        CHECK (reminder_channel IN ('email', 'whatsapp', 'email_whatsapp'));
    END IF;
END $$;

-- 5. Row-Level Security Policies
ALTER TABLE public.creator_waba_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waba_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_reminder_logs ENABLE ROW LEVEL SECURITY;

-- Creator WABA Connections RLS
CREATE POLICY "Creators can manage their own WABA connection"
    ON public.creator_waba_connections FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role full access to creator_waba_connections"
    ON public.creator_waba_connections FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

-- WABA Templates RLS
CREATE POLICY "Creators can manage their own WABA templates"
    ON public.waba_templates FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role full access to waba_templates"
    ON public.waba_templates FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);

-- WhatsApp Reminder Logs RLS
CREATE POLICY "Creators can view their own WhatsApp reminder logs"
    ON public.whatsapp_reminder_logs FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Service role full access to whatsapp_reminder_logs"
    ON public.whatsapp_reminder_logs FOR ALL
    TO service_role
    USING (TRUE)
    WITH CHECK (TRUE);
