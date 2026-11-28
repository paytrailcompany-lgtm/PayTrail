'use server';

import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { safeDecryptPan, safeDecryptGstin, safeDecryptBankDetails } from '@/lib/security/encryption';
import { logAuditEvent } from '@/lib/audit';
import { hashIpForAudit } from '@/lib/dpdp/hashing';
import { logger } from '@/lib/logger';
import { deleteAccountConfirmationSchema } from '@/lib/validations/common';
import {
  rateLimitPrivacyDual,
  extractClientIpFromHeaders,
} from '@/lib/security/ratelimit';

export interface ExportDataResult {
  success: boolean;
  data?: Record<string, unknown>;
  error?: string;
}

/**
 * Exports all user data across all platform tables in compliance
 * with DPDP Act 2023 and GDPR Right to Data Portability.
 */
export async function exportUserDataAction(): Promise<ExportDataResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  // Dual Rate Limiting on User Data Export (Per-User: 2/hr, Per-IP: 5/hr)
  const headerList = await headers();
  const clientIp = extractClientIpFromHeaders(headerList);
  const rl = await rateLimitPrivacyDual(user.id, clientIp);
  if (!rl.success) {
    return {
      success: false,
      error: 'Data export limit reached. Please wait before exporting your data again.',
    };
  }

  try {
    // 1. Fetch Profile and Decrypt Sensitive Tax/Bank Fields
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    const decryptedProfile = profile
      ? {
          ...profile,
          pan: safeDecryptPan(profile.pan).value,
          gstin: safeDecryptGstin(profile.gstin).value,
          bank_details: safeDecryptBankDetails(profile.bank_details).value,
        }
      : null;

    // 2. Fetch Deals
    const { data: deals } = await supabase
      .from('deals')
      .select('*')
      .eq('user_id', user.id);

    const dealIds = (deals || []).map((d) => d.id);

    // 3. Fetch Milestones linked to user's deals
    let milestones: unknown[] = [];
    if (dealIds.length > 0) {
      const { data: mData } = await supabase
        .from('milestones')
        .select('*')
        .in('deal_id', dealIds);
      milestones = mData || [];
    }

    // 4. Fetch Invoices
    const { data: invoices } = await supabase
      .from('invoices')
      .select('*')
      .eq('user_id', user.id);

    // 5. Fetch Payments
    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .eq('user_id', user.id);

    // 6. Fetch Contacts
    const { data: contacts } = await supabase
      .from('contacts')
      .select('*')
      .eq('user_id', user.id);

    // 7. Fetch Reminders & Rules
    const { data: reminders } = await supabase
      .from('reminders')
      .select('*')
      .eq('user_id', user.id);

    const { data: reminderRules } = await supabase
      .from('reminder_rules')
      .select('*')
      .eq('user_id', user.id);

    // 8. Fetch User's Audit Log Entries (Pseudonymize legacy raw IP records)
    const { data: rawAuditLogs } = await supabase
      .from('audit_log')
      .select('action, entity_type, entity_id, ip_address, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    const auditLogs = (rawAuditLogs || []).map((entry) => ({
      ...entry,
      ip_address: entry.ip_address
        ? /^[0-9a-f]{64}$/i.test(entry.ip_address)
          ? entry.ip_address
          : hashIpForAudit(entry.ip_address)
        : 'ip_unknown',
    }));

    const exportPayload = {
      export_version: '1.0',
      generated_at: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email,
        created_at: user.created_at,
      },
      profile: decryptedProfile,
      deals: deals || [],
      milestones,
      invoices: invoices || [],
      payments: payments || [],
      contacts: contacts || [],
      reminders: reminders || [],
      reminder_rules: reminderRules || [],
      compliance_audit_ledger: auditLogs || [],
    };

    // Log the data export event in the immutable audit log
    await logAuditEvent({
      userId: user.id,
      action: 'export_account_data',
      entityType: 'account',
      entityId: user.id,
      metadata: {
        dealCount: deals?.length || 0,
        invoiceCount: invoices?.length || 0,
      },
    });

    return { success: true, data: exportPayload };
  } catch (err) {
    logger.error('Failed to export user account data', err, { userId: user.id });
    return { success: false, error: 'Failed to compile account archive. Please try again.' };
  }
}

export interface DeleteAccountResult {
  success: boolean;
  error?: string;
}

/**
 * Executes creator account closure, wiping PII and settlement credentials
 * while preserving required tax records under Indian statutory law (Sec 44AA / CGST Sec 36).
 */
export async function deleteAccountAction(confirmationText: string): Promise<DeleteAccountResult> {
  await assertNotViewAsReadOnly();
  const validation = deleteAccountConfirmationSchema.safeParse({ confirmationText });
  if (!validation.success) {
    return {
      success: false,
      error: validation.error.issues[0]?.message || 'Please type "DELETE MY ACCOUNT" exactly to confirm account closure.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  // Dual Rate Limiting on Account Closure (Per-User: 2/hr, Per-IP: 5/hr)
  const headerList = await headers();
  const clientIp = extractClientIpFromHeaders(headerList);
  const rl = await rateLimitPrivacyDual(user.id, clientIp);
  if (!rl.success) {
    return {
      success: false,
      error: 'Account closure request limit reached. Please wait before trying again.',
    };
  }

  try {
    const serviceClient = createServiceClient();

    // 1. Record final audit log entry before deactivation
    await logAuditEvent({
      userId: user.id,
      action: 'delete_account',
      entityType: 'account',
      entityId: user.id,
      metadata: { requested_at: new Date().toISOString() },
    });

    // 2. Anonymize profile, purge active contacts/reminders, wipe bank coordinates
    const { error: rpcError } = await serviceClient.rpc('anonymize_and_deactivate_creator_account', {
      target_user_id: user.id,
    });

    if (rpcError) {
      // Direct SQL cleanup fallback if stored procedure is pending migration execution
      await serviceClient.from('contacts').delete().eq('user_id', user.id);
      await serviceClient.from('reminders').delete().eq('user_id', user.id);
      await serviceClient.from('reminder_rules').delete().eq('user_id', user.id);
      await serviceClient.from('whatsapp_messages').delete().eq('user_id', user.id);
      await serviceClient
        .from('profiles')
        .update({
          full_name: 'Deactivated Creator',
          business_name: 'Archived Studio',
          handle: `deactivated_${Math.random().toString(36).slice(2, 8)}`,
          address: '[REDACTED_PER_DPDP_ACT]',
          upi_id: '',
          bank_details: null,
          onboarding_completed: false,
          plan: 'free',
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);
    }

    // 3. Delete auth account
    await serviceClient.auth.admin.deleteUser(user.id);

    // 4. Sign out
    await supabase.auth.signOut();

    return { success: true };
  } catch (err) {
    logger.error('Exception during creator account deletion', err, { userId: user.id });
    return { success: false, error: 'Failed to complete account deletion. Please try again.' };
  }
}

