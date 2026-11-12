-- ==============================================================================
-- PayTrail Security Hardening Migration - Phase 2 Group B
-- Locks down SECURITY DEFINER functions, search_path pinning, RLS policies,
-- and anonymous table/column exposure.
-- ==============================================================================

-- 1. Pin search_path on utility & trigger SECURITY DEFINER functions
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

-- 2. Lock down anonymize_and_deactivate_creator_account (was callable by anon!)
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

-- 3. Lock down increment_studio_usage (prevent cross-user quota exhaustion via RPC)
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

-- 4. Pin search_path & restrict increment_link_page_views to server-side service_role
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

REVOKE ALL ON FUNCTION public.increment_link_page_views(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_link_page_views(TEXT) TO service_role;

-- 5. Close anon UPI/user_id leak on creator_link_pages & direct PostgREST spam on abuse reports
DROP POLICY IF EXISTS "Public can view active creator link pages" ON public.creator_link_pages;
REVOKE SELECT ON public.creator_link_pages FROM anon;

DROP POLICY IF EXISTS "Anyone can submit abuse reports" ON public.link_page_abuse_reports;
REVOKE INSERT ON public.link_page_abuse_reports FROM anon, authenticated;

-- 6. Close anon direct inserts on support_inquiries (server action uses service_role)
DROP POLICY IF EXISTS "Creators and visitors can insert support inquiries" ON public.support_inquiries;
DROP POLICY IF EXISTS "Creators can insert own support inquiries" ON public.support_inquiries;
REVOKE INSERT ON public.support_inquiries FROM anon;
CREATE POLICY "Creators can insert own support inquiries"
    ON public.support_inquiries FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id AND user_id IS NOT NULL);

-- 7. Close forged authenticated audit_log NULL rows & admin_blocked_attempts inserts
DROP POLICY IF EXISTS "Users can insert own audit logs" ON public.audit_log;
CREATE POLICY "Users can insert own audit logs"
    ON public.audit_log FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id AND user_id IS NOT NULL);

DROP POLICY IF EXISTS "Service role can insert blocked attempts" ON public.admin_blocked_attempts;
REVOKE INSERT, UPDATE, DELETE ON public.admin_blocked_attempts FROM anon, authenticated;
CREATE POLICY "Service role can insert blocked attempts"
    ON public.admin_blocked_attempts FOR INSERT
    TO service_role
    WITH CHECK (TRUE);

-- 8. Revoke unnecessary anon access on brands & explicitly bind billing tables to authenticated
REVOKE SELECT ON public.brands FROM anon;
REVOKE ALL ON public.billing_profiles, public.pending_checkout, public.subscriptions FROM anon;
