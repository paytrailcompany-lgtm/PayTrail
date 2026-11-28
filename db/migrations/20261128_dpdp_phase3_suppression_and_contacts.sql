-- ==============================================================================
-- PayTrail DPDP Act 2023 Compliance Architecture: Phase 3
-- Third-Party Contact Data, Opt-Out, and Global Suppression
--
-- Statutory References:
-- - Section 4 & 6 (Lawful Grounds, Purpose Limitation & Affirmative Consent)
-- - Section 7 (Legitimate Uses & Commercial Relationship Records)
-- - Section 8(5) (Security Safeguards & Privacy-Preserving Hashed Suppression)
-- - Section 12 (Right of Data Principals to Withdraw Consent and Request Erasure)
-- ==============================================================================

-- 1. Extend contacts table with creator warranty and opt-out tracking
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

-- 2. Global Privacy-Preserving Suppression List
-- PRIVACY SAFEGUARD: Stores ONLY keyed HMAC-SHA256 hashes of identifiers.
-- Never stores plain email addresses or phone numbers in the suppression directory.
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

-- Enable RLS on global_suppression_list
ALTER TABLE public.global_suppression_list ENABLE ROW LEVEL SECURITY;

-- Deny all direct client access; accessed exclusively via service role functions
DROP POLICY IF EXISTS "Deny all public access to suppression list" ON public.global_suppression_list;
CREATE POLICY "Deny all public access to suppression list"
  ON public.global_suppression_list
  FOR ALL
  USING (false);

-- 3. External Data Subject Rights & Data Request Portal
-- Enables non-users (e.g. brand contacts) to request opt-out, access, correction, or erasure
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

-- Enable RLS on external_data_requests
ALTER TABLE public.external_data_requests ENABLE ROW LEVEL SECURITY;

-- Deny direct client queries; submissions and status lookups routed through server-side verification actions
DROP POLICY IF EXISTS "Deny direct client queries on external requests" ON public.external_data_requests;
CREATE POLICY "Deny direct client queries on external requests"
  ON public.external_data_requests
  FOR ALL
  USING (false);
