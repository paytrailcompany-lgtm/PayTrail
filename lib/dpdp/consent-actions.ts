'use server';

import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { hashIpForAudit } from './hashing';
import { logger } from '@/lib/logger';
import type {
  ConsentPurpose,
  ConsentStatus,
  ConsentChannel,
  PolicyType,
} from './types';

export interface ConsentActionResult {
  success: boolean;
  error?: string;
  data?: unknown;
}

/**
 * Extracts and cryptographically salts client IP address for privacy-safe audit trails.
 */
async function getSafeHashedIp(): Promise<{ ipHash: string; userAgent: string }> {
  const headerList = await headers();
  const forwardedFor = headerList.get('x-forwarded-for');
  const realIp = forwardedFor ? forwardedFor.split(',')[0].trim() : headerList.get('x-real-ip') || 'unknown';
  const userAgent = headerList.get('user-agent') || 'unknown';
  const ipHash = hashIpForAudit(realIp);
  return { ipHash, userAgent };
}

/**
 * Records an immutable consent decision (grant or withdrawal) into `consent_records`.
 * Strictly append-only.
 */
export async function recordConsentAction({
  purpose,
  status,
  noticeVersion = '1.0.0',
  channel = 'privacy_center',
}: {
  purpose: ConsentPurpose;
  status: ConsentStatus;
  noticeVersion?: string;
  channel?: ConsentChannel;
}): Promise<ConsentActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  // Core service cannot be withdrawn while maintaining an active account
  if (purpose === 'core_service' && status === 'withdrawn') {
    return {
      success: false,
      error: 'Essential platform consent cannot be withdrawn while your account is open. To withdraw, please use Account Closure.',
    };
  }

  try {
    const { ipHash, userAgent } = await getSafeHashedIp();
    const serviceClient = createServiceClient();

    // Append to immutable consent_records
    const { error: insertError } = await serviceClient.from('consent_records').insert({
      user_id: user.id,
      purpose,
      status,
      notice_version: noticeVersion,
      channel,
      ip_hash: ipHash,
      user_agent: userAgent,
      timestamp: new Date().toISOString(),
    });

    if (insertError) {
      logger.error('Failed to append to consent_records', insertError, { userId: user.id, purpose, status });
      return { success: false, error: 'Failed to record consent preference.' };
    }

    // If whatsapp_notifications consent is withdrawn, immediately sever active WABA connection and purge secrets
    if (purpose === 'whatsapp_notifications' && status === 'withdrawn') {
      try {
        const { data: conn } = await serviceClient
          .from('whatsapp_connections')
          .select('id')
          .eq('user_id', user.id)
          .neq('status', 'disconnected')
          .maybeSingle();

        if (conn) {
          await serviceClient
            .from('whatsapp_connection_secrets')
            .delete()
            .eq('connection_id', conn.id);

          await serviceClient
            .from('whatsapp_connections')
            .update({
              status: 'disconnected',
              updated_at: new Date().toISOString(),
            })
            .eq('id', conn.id);
        }
      } catch (waErr) {
        logger.warn('Failed severing WhatsApp connection upon consent withdrawal', waErr);
      }
    }

    return { success: true };
  } catch (err) {
    logger.error('Exception recording consent', err, { userId: user.id, purpose });
    return { success: false, error: 'An unexpected error occurred while saving your privacy preference.' };
  }
}

/**
 * Retrieves the latest consent state for each purpose for the current authenticated user.
 */
export async function getUserConsentsAction(): Promise<{
  success: boolean;
  consents?: Record<ConsentPurpose, { status: ConsentStatus; timestamp: string }>;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  try {
    const { data: records, error } = await supabase
      .from('consent_records')
      .select('purpose, status, timestamp')
      .eq('user_id', user.id)
      .order('timestamp', { ascending: true });

    if (error) {
      logger.error('Failed to fetch user consent records', error, { userId: user.id });
      return { success: false, error: 'Failed to load consent history.' };
    }

    // Fold timeline: latest record for each purpose wins
    const state: Record<string, { status: ConsentStatus; timestamp: string }> = {
      core_service: { status: 'granted', timestamp: user.created_at || new Date().toISOString() },
      marketing_emails: { status: 'withdrawn', timestamp: user.created_at || new Date().toISOString() },
      whatsapp_notifications: { status: 'withdrawn', timestamp: user.created_at || new Date().toISOString() },
      analytics: { status: 'withdrawn', timestamp: user.created_at || new Date().toISOString() },
      ai_feature_processing: { status: 'withdrawn', timestamp: user.created_at || new Date().toISOString() },
    };

    for (const r of records || []) {
      state[r.purpose] = {
        status: r.status as ConsentStatus,
        timestamp: r.timestamp,
      };
    }

    return {
      success: true,
      consents: state as Record<ConsentPurpose, { status: ConsentStatus; timestamp: string }>,
    };
  } catch (err) {
    logger.error('Exception reading consent state', err, { userId: user.id });
    return { success: false, error: 'Error retrieving privacy preferences.' };
  }
}

/**
 * Records acceptance of a specific policy version by the current user.
 */
export async function recordPolicyAcceptanceAction({
  policyType,
  version = '1.0.0',
  language = 'en',
}: {
  policyType: PolicyType;
  version?: string;
  language?: string;
}): Promise<ConsentActionResult> {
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
    const { ipHash, userAgent } = await getSafeHashedIp();

    // 1. Fetch policy_version_id
    const { data: policyVer, error: verError } = await serviceClient
      .from('policy_versions')
      .select('id')
      .eq('type', policyType)
      .eq('version', version)
      .eq('language', language)
      .maybeSingle();

    let versionId = policyVer?.id;
    if (!versionId) {
      // Fallback to English if localized version row isn't found
      const { data: fallbackVer } = await serviceClient
        .from('policy_versions')
        .select('id')
        .eq('type', policyType)
        .eq('version', version)
        .eq('language', 'en')
        .maybeSingle();
      versionId = fallbackVer?.id;
    }

    if (!versionId) {
      logger.warn('Policy version row missing in database', { policyType, version, language });
    } else {
      // Upsert into user_policy_acceptances
      await serviceClient.from('user_policy_acceptances').upsert(
        {
          user_id: user.id,
          policy_version_id: versionId,
          policy_type: policyType,
          version,
          language,
          accepted_at: new Date().toISOString(),
          ip_hash: ipHash,
          user_agent: userAgent,
        },
        { onConflict: 'user_id,policy_type,version' }
      );
    }

    // 2. Update profiles table
    const updatePayload: {
      is_adult_confirmed: boolean;
      last_reconsent_at: string;
      updated_at: string;
      accepted_privacy_version?: string;
      accepted_terms_version?: string;
    } = {
      is_adult_confirmed: true,
      last_reconsent_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (policyType === 'privacy_notice') {
      updatePayload.accepted_privacy_version = version;
    } else if (policyType === 'terms') {
      updatePayload.accepted_terms_version = version;
    }

    await serviceClient
      .from('profiles')
      .update(updatePayload)
      .eq('id', user.id);

    return { success: true };
  } catch (err) {
    logger.error('Exception recording policy acceptance', err, { userId: user.id, policyType });
    return { success: false, error: 'Failed to record policy acceptance.' };
  }
}

/**
 * Checks whether the current user is required to re-accept an updated policy version.
 */
export async function checkReconsentRequiredAction(): Promise<{
  required: boolean;
  needsPrivacyAcceptance: boolean;
  needsTermsAcceptance: boolean;
  currentPrivacyVersion: string;
  currentTermsVersion: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      required: false,
      needsPrivacyAcceptance: false,
      needsTermsAcceptance: false,
      currentPrivacyVersion: '1.0.0',
      currentTermsVersion: '1.0.0',
    };
  }

  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('accepted_privacy_version, accepted_terms_version, is_adult_confirmed')
      .eq('id', user.id)
      .maybeSingle();

    const activePrivacyVer = '1.0.0';
    const activeTermsVer = '1.0.0';

    const needsPrivacy = !profile?.accepted_privacy_version || profile.accepted_privacy_version !== activePrivacyVer;
    const needsTerms = !profile?.accepted_terms_version || profile.accepted_terms_version !== activeTermsVer;
    const needsAge = profile?.is_adult_confirmed !== true;

    return {
      required: needsPrivacy || needsTerms || needsAge,
      needsPrivacyAcceptance: needsPrivacy,
      needsTermsAcceptance: needsTerms,
      currentPrivacyVersion: activePrivacyVer,
      currentTermsVersion: activeTermsVer,
    };
  } catch {
    return {
      required: false,
      needsPrivacyAcceptance: false,
      needsTermsAcceptance: false,
      currentPrivacyVersion: '1.0.0',
      currentTermsVersion: '1.0.0',
    };
  }
}
