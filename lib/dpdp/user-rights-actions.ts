'use server';

import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { signExportDownloadToken } from './export';
import { logAuditEvent } from '@/lib/audit';
import { logger } from '@/lib/logger';
import {
  rateLimitPrivacyDual,
  extractClientIpFromHeaders,
} from '@/lib/security/ratelimit';
import { sendGrievanceAcknowledgementEmail } from '@/lib/resend';
import { siteConfig } from '@/lib/site-config';
import { z } from 'zod';

export interface UserRightsActionResult {
  success: boolean;
  error?: string;
  data?: unknown;
}

const nominationSchema = z.object({
  nomineeName: z.string().trim().min(2, 'Nominee full name must be at least 2 characters'),
  nomineeEmail: z.string().trim().email('Please enter a valid email for your nominee'),
  relationship: z.string().trim().max(50).optional(),
  notes: z.string().trim().max(500).optional(),
});

const grievanceSchema = z.object({
  complainantName: z.string().trim().min(2, 'Name is required'),
  complainantEmail: z.string().trim().email('Valid email is required'),
  subject: z.string().trim().min(5, 'Subject must be at least 5 characters').max(150),
  description: z.string().trim().min(20, 'Please describe your concern with at least 20 characters'),
  category: z.enum([
    'data_access',
    'data_correction',
    'unauthorized_processing',
    'erasure',
    'consent_issue',
    'general_privacy',
  ]),
});

/**
 * Loads all overview data for the logged-in /privacy-center dashboard
 */
export async function getPrivacyCenterOverviewAction() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  try {
    const [
      { data: profile },
      { data: nomination },
      { data: activeDeletion },
      { data: recentRequests },
      { data: grievanceTickets },
    ] = await Promise.all([
      supabase.from('profiles').select('accepted_privacy_version, accepted_terms_version, last_reconsent_at, is_adult_confirmed').eq('id', user.id).single(),
      supabase.from('user_nominations').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('account_deletion_requests').select('*').eq('user_id', user.id).eq('status', 'scheduled').maybeSingle(),
      supabase.from('privacy_requests').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
      supabase.from('grievance_tickets').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
    ]);

    return {
      success: true,
      data: {
        profile,
        nomination,
        activeDeletion,
        recentRequests: recentRequests || [],
        grievanceTickets: grievanceTickets || [],
      },
    };
  } catch (err) {
    logger.error('Failed to load Privacy Center overview', err, { userId: user.id });
    return { success: false, error: 'Failed to load privacy details.' };
  }
}

/**
 * Generates an authenticated short-lived (15-min) download URL for export
 */
export async function generateExportDownloadUrlAction(format: 'json' | 'csv'): Promise<UserRightsActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  // Rate Limiting (Dual IP & User: 5/hr)
  const headerList = await headers();
  const clientIp = extractClientIpFromHeaders(headerList);
  const rl = await rateLimitPrivacyDual(user.id, clientIp);
  if (!rl.success) {
    return {
      success: false,
      error: 'Data export limit reached. Please wait before generating another download link.',
    };
  }

  const token = signExportDownloadToken(user.id, format);
  const downloadUrl = `/api/privacy/export-download?token=${token}`;

  return {
    success: true,
    data: { downloadUrl, format, expiresInMinutes: 15 },
  };
}

/**
 * Schedules account erasure with a 14-day cancellable grace period
 */
export async function scheduleAccountErasureAction(confirmationText: string): Promise<UserRightsActionResult> {
  await assertNotViewAsReadOnly();

  if (confirmationText.trim().toUpperCase() !== 'DELETE MY ACCOUNT') {
    return {
      success: false,
      error: 'Please type "DELETE MY ACCOUNT" exactly to confirm closure request.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  // Rate Limiting
  const headerList = await headers();
  const clientIp = extractClientIpFromHeaders(headerList);
  const rl = await rateLimitPrivacyDual(user.id, clientIp);
  if (!rl.success) {
    return { success: false, error: 'Request rate limit reached. Please wait.' };
  }

  try {
    const serviceClient = createServiceClient();
    const scheduledPurgeAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

    const { error: upsertError } = await serviceClient
      .from('account_deletion_requests')
      .upsert(
        {
          user_id: user.id,
          status: 'scheduled',
          grace_period_days: 14,
          scheduled_purge_at: scheduledPurgeAt,
          cancelled_at: null,
          created_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

    if (upsertError) {
      logger.error('Failed to schedule account deletion request', upsertError, { userId: user.id });
      return { success: false, error: 'Unable to schedule account deletion. Please try again.' };
    }

    // Record formal privacy request entry
    await serviceClient.from('privacy_requests').insert({
      user_id: user.id,
      request_type: 'erasure',
      status: 'pending',
      target_completion_date: scheduledPurgeAt,
      details: { grace_period_days: 14, requested_at: new Date().toISOString() },
    });

    await logAuditEvent({
      userId: user.id,
      action: 'delete_account',
      entityType: 'account',
      entityId: user.id,
      metadata: { status: 'scheduled_grace_period', scheduledPurgeAt },
    });

    return {
      success: true,
      data: { scheduledPurgeAt, gracePeriodDays: 14 },
    };
  } catch (err) {
    logger.error('Exception scheduling account erasure', err, { userId: user.id });
    return { success: false, error: 'Failed to process account closure request.' };
  }
}

/**
 * Cancels a pending account erasure request within the 14-day grace period
 */
export async function cancelAccountErasureAction(): Promise<UserRightsActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  try {
    const serviceClient = createServiceClient();

    const { error: updateError } = await serviceClient
      .from('account_deletion_requests')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
        cancellation_reason: 'User cancelled during 14-day grace period',
      })
      .eq('user_id', user.id)
      .eq('status', 'scheduled');

    if (updateError) {
      logger.error('Failed to cancel account deletion', updateError, { userId: user.id });
      return { success: false, error: 'Failed to cancel deletion request.' };
    }

    // Update privacy request status
    await serviceClient
      .from('privacy_requests')
      .update({ status: 'cancelled', completed_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .eq('request_type', 'erasure')
      .eq('status', 'pending');

    await logAuditEvent({
      userId: user.id,
      action: 'delete_account',
      entityType: 'account',
      entityId: user.id,
      metadata: { status: 'cancelled_by_user' },
    });

    return { success: true };
  } catch (err) {
    logger.error('Exception cancelling account erasure', err, { userId: user.id });
    return { success: false, error: 'Failed to cancel account erasure request.' };
  }
}

/**
 * Right to Nominate (Section 14): Saves or updates nominee details
 */
export async function saveNominationAction(input: {
  nomineeName: string;
  nomineeEmail: string;
  relationship?: string;
  notes?: string;
}): Promise<UserRightsActionResult> {
  await assertNotViewAsReadOnly();
  const validation = nominationSchema.safeParse(input);
  if (!validation.success) {
    return {
      success: false,
      error: validation.error.issues[0]?.message || 'Please provide valid nominee details.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  try {
    const serviceClient = createServiceClient();
    const { nomineeName, nomineeEmail, relationship, notes } = validation.data;

    const { error: upsertError } = await serviceClient.from('user_nominations').upsert(
      {
        user_id: user.id,
        nominee_name: nomineeName,
        nominee_email: nomineeEmail,
        relationship: relationship || null,
        notes: notes || null,
        status: 'active',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (upsertError) {
      logger.error('Failed to save user nomination', upsertError, { userId: user.id });
      return { success: false, error: 'Failed to update nominee.' };
    }

    // Record privacy request entry
    await serviceClient.from('privacy_requests').insert({
      user_id: user.id,
      request_type: 'nomination',
      status: 'completed',
      completed_at: new Date().toISOString(),
      details: { nomineeEmail, relationship },
    });

    await logAuditEvent({
      userId: user.id,
      action: 'update_profile',
      entityType: 'nomination',
      entityId: user.id,
      metadata: { action: 'set_nominee', nomineeEmailMasked: nomineeEmail.replace(/(?<=^.).*(?=@)/, '***') },
    });

    return { success: true };
  } catch (err) {
    logger.error('Exception saving nomination', err, { userId: user.id });
    return { success: false, error: 'Error saving nominee.' };
  }
}

/**
 * Revokes current nominee designation
 */
export async function revokeNominationAction(): Promise<UserRightsActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  try {
    const serviceClient = createServiceClient();
    await serviceClient
      .from('user_nominations')
      .update({ status: 'revoked', updated_at: new Date().toISOString() })
      .eq('user_id', user.id);

    await logAuditEvent({
      userId: user.id,
      action: 'update_profile',
      entityType: 'nomination',
      entityId: user.id,
      metadata: { action: 'revoke_nominee' },
    });

    return { success: true };
  } catch (err) {
    logger.error('Exception revoking nomination', err, { userId: user.id });
    return { success: false, error: 'Failed to revoke nominee.' };
  }
}

/**
 * Grievance Redressal (Section 13): Submits a formal ticket to the Grievance Officer
 */
export async function submitGrievanceTicketAction(input: {
  complainantName: string;
  complainantEmail: string;
  subject: string;
  description: string;
  category: 'data_access' | 'data_correction' | 'unauthorized_processing' | 'erasure' | 'consent_issue' | 'general_privacy';
}): Promise<UserRightsActionResult> {
  const validation = grievanceSchema.safeParse(input);
  if (!validation.success) {
    return {
      success: false,
      error: validation.error.issues[0]?.message || 'Please complete all grievance fields.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  try {
    const serviceClient = createServiceClient();
    const { complainantName, complainantEmail, subject, description, category } = validation.data;

    const randomSuffix = Math.random().toString(36).slice(2, 7).toUpperCase();
    const ticketNumber = `GRV-${new Date().getFullYear()}-${randomSuffix}`;
    const targetResolutionDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: ticket, error: ticketError } = await serviceClient
      .from('grievance_tickets')
      .insert({
        ticket_number: ticketNumber,
        user_id: user?.id || null,
        complainant_name: complainantName,
        complainant_email: complainantEmail,
        subject,
        description,
        category,
        status: 'open',
        target_resolution_date: targetResolutionDate,
        acknowledgement_sent_at: new Date().toISOString(),
      })
      .select('id, ticket_number')
      .single();

    if (ticketError) {
      logger.error('Failed to create grievance ticket', ticketError, { ticketNumber });
      return { success: false, error: 'Unable to register grievance. Please contact grievance@paytrail.online directly.' };
    }

    // Send automated acknowledgement email
    await sendGrievanceAcknowledgementEmail({
      recipientEmail: complainantEmail,
      recipientName: complainantName,
      ticketNumber,
      subject,
      targetDays: 7,
      grievanceOfficerName: siteConfig.grievanceOfficerName || 'Grievance Redressal Desk',
    });

    if (user) {
      await serviceClient.from('privacy_requests').insert({
        user_id: user.id,
        request_type: 'grievance',
        status: 'pending',
        target_completion_date: targetResolutionDate,
        details: { ticketNumber, category, subject },
      });

      await logAuditEvent({
        userId: user.id,
        action: 'security_alert',
        entityType: 'grievance',
        entityId: ticket.id,
        metadata: { ticketNumber, category },
      });
    }

    return {
      success: true,
      data: { ticketNumber, targetResolutionDate },
    };
  } catch (err) {
    logger.error('Exception filing grievance', err);
    return { success: false, error: 'Failed to submit grievance ticket.' };
  }
}

/**
 * Data Correction (Section 12(1)): Submits a formal correction request for read-only records
 */
export async function submitDataCorrectionRequestAction(input: {
  fieldToCorrect: string;
  proposedCorrection: string;
  reason: string;
}): Promise<UserRightsActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  if (!input.fieldToCorrect || !input.proposedCorrection) {
    return { success: false, error: 'Please specify the field and the proposed correction.' };
  }

  try {
    const serviceClient = createServiceClient();
    const targetCompletionDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    await serviceClient.from('privacy_requests').insert({
      user_id: user.id,
      request_type: 'correction',
      status: 'pending',
      target_completion_date: targetCompletionDate,
      details: {
        fieldToCorrect: input.fieldToCorrect.trim(),
        proposedCorrection: input.proposedCorrection.trim(),
        reason: (input.reason || '').trim(),
      },
    });

    await logAuditEvent({
      userId: user.id,
      action: 'update_profile',
      entityType: 'privacy_correction_request',
      entityId: user.id,
      metadata: { fieldToCorrect: input.fieldToCorrect },
    });

    return { success: true };
  } catch (err) {
    logger.error('Exception submitting correction request', err, { userId: user.id });
    return { success: false, error: 'Failed to submit data correction request.' };
  }
}
