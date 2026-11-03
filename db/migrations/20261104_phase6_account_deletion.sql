-- ==============================================================================
-- PayTrail Security Hardening Migration - Phase 6: Privacy & Account Anonymization
-- Compliant with DPDP Act 2023 & Indian Tax Law (Sec 44AA / CGST Sec 36)
-- ==============================================================================

-- Stored procedure: Anonymizes creator PII while retaining required tax records
CREATE OR REPLACE FUNCTION public.anonymize_and_deactivate_creator_account(target_user_id UUID)
RETURNS VOID AS $$
BEGIN
    -- 1. Purge personal contacts and phone numbers
    DELETE FROM public.contacts WHERE user_id = target_user_id;

    -- 2. Purge automated reminder logs and active schedules
    DELETE FROM public.reminders WHERE user_id = target_user_id;
    DELETE FROM public.reminder_rules WHERE user_id = target_user_id;

    -- 3. Purge WhatsApp messaging logs
    DELETE FROM public.whatsapp_messages WHERE user_id = target_user_id;

    -- 4. Anonymize creator profile (wipes bank details, address, UPI, frees handle)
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

    -- 5. Mark non-invoiced draft deals as cancelled/archived
    UPDATE public.deals
    SET
        status = 'cancelled',
        notes = '[Account closed by creator]',
        updated_at = now()
    WHERE user_id = target_user_id AND status = 'draft';

    -- Note: Invoices and associated payment records remain in their statutory state
    -- for the statutory 7-year retention period under Sec 44AA Income-tax Act.
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

