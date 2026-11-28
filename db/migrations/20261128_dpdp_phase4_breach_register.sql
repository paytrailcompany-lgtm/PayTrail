-- Migration: 20261128_dpdp_phase4_breach_register.sql
-- Description: Personal data breach incident register and statutory notification compiler
-- Enforces DPDP Act 2023 Sec 8(6), DPDP Rules 2025, and CERT-In incident management obligations
-- Access Control: Strict RLS (deny all for public/client; accessed only via backend service_role / verified owner context)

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

-- Indices for incident lookups and auditing
CREATE INDEX IF NOT EXISTS idx_dpdp_breach_code ON public.dpdp_breach_incidents(incident_code);
CREATE INDEX IF NOT EXISTS idx_dpdp_breach_status ON public.dpdp_breach_incidents(status);
CREATE INDEX IF NOT EXISTS idx_dpdp_breach_severity ON public.dpdp_breach_incidents(severity);
CREATE INDEX IF NOT EXISTS idx_dpdp_breach_detected ON public.dpdp_breach_incidents(detected_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.dpdp_breach_incidents ENABLE ROW LEVEL SECURITY;

-- Default Deny Policy: Public, anonymous, and standard authenticated users cannot select/insert/update/delete
DROP POLICY IF EXISTS "Deny all client access to dpdp_breach_incidents" ON public.dpdp_breach_incidents;
CREATE POLICY "Deny all client access to dpdp_breach_incidents"
  ON public.dpdp_breach_incidents
  FOR ALL
  USING (false);

COMMENT ON TABLE public.dpdp_breach_incidents IS 'Confidential breach incident register supporting DPDP Act Sec 8(6) intimation and CERT-In cyber incident reporting';
