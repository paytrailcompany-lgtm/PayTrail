-- ==============================================================================
-- PayTrail Security Hardening Migration - Phase 4: Auth & Abuse Protection
-- Replay Protection Ledger for Razorpay & WhatsApp Webhooks
-- ==============================================================================

-- 1. Create Processed Webhooks Ledger (Prevents Replay Attacks & Duplicate Processing)
CREATE TABLE IF NOT EXISTS public.processed_webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'whatsapp')),
    webhook_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload_hash TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_webhook_provider_id UNIQUE (provider, webhook_id)
);

CREATE INDEX IF NOT EXISTS idx_processed_webhooks_lookup 
    ON public.processed_webhooks (provider, webhook_id);

CREATE INDEX IF NOT EXISTS idx_processed_webhooks_time 
    ON public.processed_webhooks (processed_at DESC);

-- Enable strict Row-Level Security
ALTER TABLE public.processed_webhooks ENABLE ROW LEVEL SECURITY;

-- Revoke all access from anon and authenticated roles
-- Webhooks are strictly handled by server-side webhook endpoints using service_role
REVOKE ALL ON public.processed_webhooks FROM anon;
REVOKE ALL ON public.processed_webhooks FROM authenticated;

