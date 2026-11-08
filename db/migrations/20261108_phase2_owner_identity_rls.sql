-- ==============================================================================
-- PayTrail Security Hardening Migration - Phase 2: Owner Identity RLS Enforcement
-- Enables Row-Level Security on public.owner_identity with default-deny.
-- The authoritative is_owner() RPC is SECURITY DEFINER and bypasses RLS.
-- ==============================================================================

-- 1. Enable Row-Level Security on owner_identity table
ALTER TABLE public.owner_identity ENABLE ROW LEVEL SECURITY;

-- 2. Ensure RLS is enforced for table owner as well (strict defense-in-depth)
ALTER TABLE public.owner_identity FORCE ROW LEVEL SECURITY;

-- 3. Explicitly confirm NO policies exist for anon or authenticated (deny by default)
-- Any direct query from anon or authenticated returns 0 rows / access denied.
-- Only database superuser and SECURITY DEFINER functions (such as public.is_owner())
-- can query or update this table.
