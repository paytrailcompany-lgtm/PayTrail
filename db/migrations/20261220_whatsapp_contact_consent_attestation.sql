-- Migration: WhatsApp Contact Consent Attestation & Opt-Out Audit Columns
-- Status: Prepared for review (DO NOT auto-apply to live DB without owner approval)
-- Reversible: Down migration included at the bottom of this file.

BEGIN;

ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS whatsapp_consent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS whatsapp_consent_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS whatsapp_consent_text TEXT,
  ADD COLUMN IF NOT EXISTS is_opted_out BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS opted_out_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS opt_out_reason TEXT;

-- Backfill safety: index for fast filtering during reminder dispatch
CREATE INDEX IF NOT EXISTS idx_contacts_whatsapp_consent
  ON public.contacts (brand_id, user_id)
  WHERE whatsapp_consent_at IS NOT NULL AND is_opted_out = FALSE;

-- Immutable attestation log table for DPDP & Meta compliance audits
CREATE TABLE IF NOT EXISTS public.whatsapp_consent_attestations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  attestation_text TEXT NOT NULL,
  attested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source TEXT NOT NULL DEFAULT 'contact_dialog'
);

ALTER TABLE public.whatsapp_consent_attestations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'whatsapp_consent_attestations'
      AND policyname = 'Creators can view own consent attestations'
  ) THEN
    CREATE POLICY "Creators can view own consent attestations"
      ON public.whatsapp_consent_attestations
      FOR SELECT
      USING (auth.uid() = creator_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'whatsapp_consent_attestations'
      AND policyname = 'Creators can insert own consent attestations'
  ) THEN
    CREATE POLICY "Creators can insert own consent attestations"
      ON public.whatsapp_consent_attestations
      FOR INSERT
      WITH CHECK (auth.uid() = creator_id AND creator_id IS NOT NULL);
  END IF;
END
$$;

COMMIT;

-- =========================================================================
-- DOWN / ROLLBACK SCRIPT (run manually only if reverting this migration)
-- =========================================================================
-- BEGIN;
-- DROP TABLE IF EXISTS public.whatsapp_consent_attestations;
-- DROP INDEX IF EXISTS idx_contacts_whatsapp_consent;
-- ALTER TABLE public.contacts
--   DROP COLUMN IF EXISTS opt_out_reason,
--   DROP COLUMN IF EXISTS opted_out_at,
--   DROP COLUMN IF EXISTS is_opted_out,
--   DROP COLUMN IF EXISTS whatsapp_consent_text,
--   DROP COLUMN IF EXISTS whatsapp_consent_by,
--   DROP COLUMN IF EXISTS whatsapp_consent_at;
-- COMMIT;
