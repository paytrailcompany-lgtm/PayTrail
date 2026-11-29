'use server';

import crypto from 'crypto';
import { createServiceClient } from '@/lib/supabase/service';
import {
  generateDeletionCertificate,
  formatDeletionCertificateText,
  type DeletionCertificate,
} from './deletion-certificate';
import { calculateRetentionCutoff } from './retention_config';
import { sendErasureConfirmationEmail } from '@/lib/resend';
import { logger } from '@/lib/logger';

export interface ErasureExecutionResult {
  success: boolean;
  userId: string;
  certificate?: DeletionCertificate;
  archivedInvoicesCount?: number;
  error?: string;
}

export interface ErasureCycleMetrics {
  accountsProcessed: number;
  accountsFailed: number;
  whatsappSessionsPurged: number;
  abuseReportsPurged: number;
  adminBlockedAttemptsPurged: number;
  completedAt: string;
}

/**
 * Executes the full statutory erasure & anonymization pipeline for a single user account
 * under Section 12(3) and Section 8(7) of the Digital Personal Data Protection Act, 2023.
 */
export async function executeAccountErasure(userId: string): Promise<ErasureExecutionResult> {
  const supabase = createServiceClient();
  const nowIso = new Date().toISOString();

  try {
    // 1. Fetch user auth & profile details (to send completion certificate and record tax archives)
    const [profileRes, authUserRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, full_name, business_name, pan, gstin')
        .eq('id', userId)
        .maybeSingle(),
      supabase.auth.admin.getUserById(userId),
    ]);

    const profile = profileRes.data;
    const recipientEmail = authUserRes.data?.user?.email;
    const recipientName = profile?.full_name || profile?.business_name || 'Creator';

    // 2. Fetch pending deletion request details (to preserve request timestamp)
    const { data: delRequest } = await supabase
      .from('account_deletion_requests')
      .select('id, created_at, status')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const requestedAt = delRequest?.created_at || nowIso;

    // 3. Selective Statutory Tax Archive (Income Tax Act Sec 44AA / CGST Act Sec 36)
    // Archive invoices prior to record purge
    let archivedCount = 0;
    const { data: userInvoices } = await supabase
      .from('invoices')
      .select('*')
      .eq('user_id', userId);

    if (userInvoices && userInvoices.length > 0) {
      const taxRetentionCutoff = new Date();
      taxRetentionCutoff.setUTCFullYear(taxRetentionCutoff.getUTCFullYear() + 8);
      const retentionDate = taxRetentionCutoff.toISOString().split('T')[0];

      for (const inv of userInvoices) {
        // Look up brand name if available
        let brandName = 'Commercial Brand';
        if (inv.deal_id) {
          const { data: deal } = await supabase
            .from('deals')
            .select('brands (name)')
            .eq('id', inv.deal_id)
            .maybeSingle();
          if (deal && deal.brands && typeof deal.brands === 'object' && 'name' in deal.brands) {
            brandName = (deal.brands as { name: string }).name || brandName;
          }
        }

        await supabase.from('statutory_tax_archives').insert({
          user_id: userId,
          invoice_id: inv.id,
          invoice_number: inv.invoice_number,
          creator_legal_name: recipientName,
          creator_pan_encrypted: profile?.pan || '',
          creator_gstin_encrypted: profile?.gstin || null,
          brand_name: brandName,
          gross_amount_paise: inv.total_paise,
          tax_amount_paise: inv.tax_paise || 0,
          invoice_pdf_url: inv.pdf_url || '',
          invoice_date: inv.issue_date || nowIso.split('T')[0],
          retention_until: retentionDate,
          legal_basis: 'Income Tax Act 1961 Sec 44AA & CGST Act 2017 Sec 36',
          archived_at: nowIso,
        });
        archivedCount++;
      }
    }

    // 4. Irreversible Profile Anonymization & Deactivation
    const randomHex = crypto.randomBytes(4).toString('hex');
    await supabase
      .from('profiles')
      .update({
        full_name: 'Deleted Creator',
        business_name: 'Archived Studio',
        handle: `deleted_${randomHex}`,
        address: '[REDACTED_PER_DPDP_ACT]',
        upi_id: '',
        bank_details: null,
        onboarding_completed: false,
        plan: 'free',
        updated_at: nowIso,
      })
      .eq('id', userId);

    // 5. Hard Deletion of Associated Personal Data Entities
    await Promise.all([
      supabase.from('contacts').delete().eq('user_id', userId),
      supabase.from('reminders').delete().eq('user_id', userId),
      supabase.from('reminder_rules').delete().eq('user_id', userId),
      supabase.from('whatsapp_messages').delete().eq('user_id', userId),
      supabase.from('creator_whatsapp_accounts').delete().eq('user_id', userId),
      supabase.from('creator_waba_connections').delete().eq('user_id', userId),
      supabase.from('whatsapp_connections').delete().eq('user_id', userId),
      supabase.from('whatsapp_reminder_logs').update({ recipient_phone: 'DELETED', recipient_name: 'DELETED' }).eq('user_id', userId),
      supabase.from('whatsapp_deal_sessions').delete().eq('user_id', userId),
      supabase.from('creator_link_pages').delete().eq('user_id', userId),
      supabase.from('user_policy_acceptances').delete().eq('user_id', userId),
      supabase.from('user_nominations').delete().eq('user_id', userId),
      supabase.from('deals').delete().eq('user_id', userId),
    ]);

    // 6. Anonymize user reference in security audit logs
    try {
      await supabase.rpc('anonymize_audit_log_user', { target_user_id: userId });
    } catch (rpcErr) {
      logger.error('Error invoking anonymize_audit_log_user RPC:', rpcErr);
    }

    // 7. Generate Cryptographically Signed Deletion Certificate
    const certificate = generateDeletionCertificate({
      userId,
      requestedAt,
      completedAt: nowIso,
      hasArchivedInvoices: archivedCount > 0,
    });

    const certText = formatDeletionCertificateText(certificate);

    // 8. Update account_deletion_requests record
    if (delRequest) {
      await supabase
        .from('account_deletion_requests')
        .update({
          status: 'executed',
          executed_at: nowIso,
        })
        .eq('id', delRequest.id);
    }

    // 9. Dispatch completion confirmation email with certificate
    if (recipientEmail) {
      try {
        await sendErasureConfirmationEmail({
          recipientEmail,
          recipientName,
          certificateId: certificate.certificateId,
          anonymizedSubjectHash: certificate.anonymizedUserHash,
          certificateText: certText,
          hasArchivedInvoices: archivedCount > 0,
        });
      } catch (emailErr) {
        logger.error('Failed to dispatch erasure confirmation email:', emailErr);
      }
    }

    logger.info('Account erasure completed successfully', {
      userId,
      certificateId: certificate.certificateId,
      archivedInvoices: archivedCount,
    });

    return {
      success: true,
      userId,
      certificate,
      archivedInvoicesCount: archivedCount,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown erasure pipeline failure';
    logger.error('Account erasure pipeline failure:', { userId, error: errorMsg });
    return {
      success: false,
      userId,
      error: errorMsg,
    };
  }
}

/**
 * Scheduled Daily Retention & Erasure Maintenance Cycle
 * Finds pending account erasures past their grace period and purges expired telemetry.
 */
export async function runScheduledErasureCycle(): Promise<ErasureCycleMetrics> {
  const supabase = createServiceClient();
  const nowIso = new Date().toISOString();

  let accountsProcessed = 0;
  let accountsFailed = 0;
  let whatsappSessionsPurged = 0;
  let abuseReportsPurged = 0;
  let adminBlockedAttemptsPurged = 0;

  // 1. Process Due Account Erasures (Grace period elapsed)
  const { data: dueErasures } = await supabase
    .from('account_deletion_requests')
    .select('id, user_id, scheduled_purge_at')
    .eq('status', 'scheduled')
    .lte('scheduled_purge_at', nowIso);

  if (dueErasures && dueErasures.length > 0) {
    for (const req of dueErasures) {
      const res = await executeAccountErasure(req.user_id);
      if (res.success) {
        accountsProcessed++;
      } else {
        accountsFailed++;
      }
    }
  }

  // 2. Purge Expired WhatsApp Deal Sessions (7 days retention cutoff)
  try {
    const sessionCutoff = calculateRetentionCutoff('WHATSAPP_DEAL_SESSIONS').toISOString();
    const { count } = await supabase
      .from('whatsapp_deal_sessions')
      .delete({ count: 'exact' })
      .lte('created_at', sessionCutoff);

    whatsappSessionsPurged = count || 0;
  } catch (err) {
    logger.error('Error purging expired WhatsApp deal sessions:', err);
  }

  // 3. Purge Expired Link Page Abuse Reports (180 days cutoff)
  try {
    const cutoff180 = new Date();
    cutoff180.setUTCDate(cutoff180.getUTCDate() - 180);
    const { count } = await supabase
      .from('link_page_abuse_reports')
      .delete({ count: 'exact' })
      .lte('created_at', cutoff180.toISOString());

    abuseReportsPurged = count || 0;
  } catch (err) {
    logger.error('Error purging expired abuse reports:', err);
  }

  // 4. Purge Expired Admin Blocked Attempts (90 days cutoff)
  try {
    const cutoff90 = calculateRetentionCutoff('ADMIN_BLOCKED_ATTEMPTS').toISOString();
    const { count } = await supabase
      .from('admin_blocked_attempts')
      .delete({ count: 'exact' })
      .lte('created_at', cutoff90);

    adminBlockedAttemptsPurged = count || 0;
  } catch (err) {
    logger.error('Error purging expired admin blocked attempts:', err);
  }

  return {
    accountsProcessed,
    accountsFailed,
    whatsappSessionsPurged,
    abuseReportsPurged,
    adminBlockedAttemptsPurged,
    completedAt: nowIso,
  };
}
