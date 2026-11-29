import 'server-only';
import crypto from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { logger } from '@/lib/logger';
import { sendSecurityAlert } from '@/lib/security/alerts';
import { logAuditEvent } from '@/lib/audit';
import { sendWhatsAppTextMessage } from '@/lib/whatsapp/client';
import {
  normalizeE164Phone,
  computePhoneNumberHash,
  hashVerificationCode,
  maskPhoneNumber,
} from '@/lib/whatsapp/verification';

export interface VerificationProcessResult {
  success: boolean;
  action: string;
  error?: string;
  userId?: string;
}

/**
 * Constant-time comparison between two hex-encoded hashes
 */
function constantTimeHashEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

/**
 * Handles inbound WhatsApp verification messages matching "VERIFY <code>".
 * Proves ownership of the sender's WhatsApp number without creating sessions or logging in.
 */
export async function handleInboundVerificationMessage({
  senderPhone,
  textBody,
  messageId,
}: {
  senderPhone: string;
  textBody: string;
  messageId: string;
}): Promise<VerificationProcessResult> {
  const normalizedSender = normalizeE164Phone(senderPhone);
  if (!normalizedSender) {
    return { success: false, action: 'invalid_sender_phone', error: 'Missing or malformed sender' };
  }

  const senderHash = computePhoneNumberHash(normalizedSender);
  const supabase = createServiceClient();

  // 1. Extract code from inbound message
  const match = textBody.trim().match(/^VERIFY\s+([A-Z0-9]{6,8})$/i);
  if (!match) {
    await sendWhatsAppTextMessage(
      normalizedSender,
      'PayTrail: Invalid verification format. To verify your number, send "VERIFY <CODE>" exactly as displayed on your PayTrail screen.'
    );
    return { success: false, action: 'invalid_code_format' };
  }

  const rawCode = match[1].toUpperCase();
  const codeHash = hashVerificationCode(rawCode);

  // 2. Query pending verification record by code_hash
  const { data: verif, error: fetchErr } = await supabase
    .from('whatsapp_verifications')
    .select('id, user_id, number_hash, number_encrypted, code_hash, expires_at, attempts, status')
    .eq('code_hash', codeHash)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (fetchErr) {
    logger.error('Database error fetching whatsapp verification', { err: fetchErr.message });
  }

  // 3. Unknown or Already Consumed Code
  if (!verif) {
    logger.warn('Inbound WhatsApp verification code not found or already consumed', {
      senderHash,
      messageId,
    });
    await sendWhatsAppTextMessage(
      normalizedSender,
      'PayTrail: Verification failed or expired. Please generate a new code in your PayTrail Settings.'
    );
    return { success: false, action: 'verification_code_not_found' };
  }

  // 4. Owner / Admin Account Exclusion Check (configurable via BLOCK_OWNER_WHATSAPP_LINKING)
  const blockOwner = process.env.BLOCK_OWNER_WHATSAPP_LINKING === 'true';
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (blockOwner && ownerEmail) {
    const { data: authUser } = await supabase.auth.admin.getUserById(verif.user_id);
    if (authUser?.user?.email?.trim().toLowerCase() === ownerEmail) {
      logger.error('Security alert: Owner account attempted WhatsApp verification via webhook', {
        userId: verif.user_id,
      });
      await supabase
        .from('whatsapp_verifications')
        .update({ status: 'failed' })
        .eq('id', verif.id);

      await sendWhatsAppTextMessage(
        normalizedSender,
        'PayTrail: Verification rejected. Administrative accounts cannot link mobile numbers for security operations.'
      );
      return { success: false, action: 'owner_account_excluded' };
    }
  }

  // 5. Expiration Check (10 Minutes)
  if (new Date(verif.expires_at) < new Date()) {
    logger.info('Inbound verification code expired', { verifId: verif.id });
    await supabase
      .from('whatsapp_verifications')
      .update({ status: 'expired' })
      .eq('id', verif.id);

    await sendWhatsAppTextMessage(
      normalizedSender,
      'PayTrail: This verification code has expired (10-minute limit). Please return to PayTrail Settings to request a fresh code.'
    );
    return { success: false, action: 'verification_expired' };
  }

  // 6. Maximum Attempts Check (Max 5 attempts)
  if (verif.attempts >= 5) {
    logger.warn('Inbound verification exceeded maximum attempts', { verifId: verif.id });
    await supabase
      .from('whatsapp_verifications')
      .update({ status: 'failed' })
      .eq('id', verif.id);

    await sendWhatsAppTextMessage(
      normalizedSender,
      'PayTrail: Maximum verification attempts exceeded. Please initiate a new verification in Settings.'
    );
    return { success: false, action: 'max_attempts_exceeded' };
  }

  // 7. Check if Sender Number is Opted Out
  const { data: optedOutAccount } = await supabase
    .from('creator_whatsapp_accounts')
    .select('id, is_opted_out')
    .eq('phone', normalizedSender)
    .eq('is_opted_out', true)
    .maybeSingle();

  if (optedOutAccount) {
    await sendWhatsAppTextMessage(
      normalizedSender,
      'PayTrail: This number is currently opted-out of WhatsApp communications. Reply START first to re-subscribe, then verify your code.'
    );
    return { success: false, action: 'number_opted_out' };
  }

  // 8. Constant-Time Phone Number Matching (Proof of Ownership)
  const isNumberMatch = constantTimeHashEqual(senderHash, verif.number_hash);

  if (!isNumberMatch) {
    const nextAttempts = verif.attempts + 1;
    const isNowFailed = nextAttempts >= 5;

    logger.warn('WhatsApp verification number mismatch detected', {
      verifId: verif.id,
      attempts: nextAttempts,
    });

    await supabase
      .from('whatsapp_verifications')
      .update({
        attempts: nextAttempts,
        status: isNowFailed ? 'failed' : 'pending',
      })
      .eq('id', verif.id);

    if (nextAttempts >= 3) {
      await sendSecurityAlert({
        type: 'RATE_LIMIT_SPIKE',
        severity: 'MEDIUM',
        source: 'whatsapp_verification_mismatch',
        details: { verifId: verif.id, attempts: nextAttempts },
      });
    }

    await sendWhatsAppTextMessage(
      normalizedSender,
      'PayTrail: Verification failed. The WhatsApp message must be sent from the exact mobile phone number entered in Settings.'
    );
    return { success: false, action: 'number_mismatch' };
  }

  // 9. Single Account Ownership Enforcement: Ensure Number is Not Linked Elsewhere
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id')
    .eq('whatsapp_number_hash', senderHash)
    .maybeSingle();

  if (existingProfile && existingProfile.id !== verif.user_id) {
    logger.warn('WhatsApp number verified elsewhere attempted linking', {
      attemptedUserId: verif.user_id,
      existingUserId: existingProfile.id,
    });

    await supabase
      .from('whatsapp_verifications')
      .update({ status: 'failed' })
      .eq('id', verif.id);

    // Generic response to prevent account enumeration
    await sendWhatsAppTextMessage(
      normalizedSender,
      'PayTrail: Unable to link this WhatsApp number. Please contact PayTrail support or check your account settings.'
    );
    return { success: false, action: 'already_linked_elsewhere' };
  }

  // 10. SUCCESS: Mark Verified & Link to User Profile
  const nowIso = new Date().toISOString();

  // A. Mark verification completed
  await supabase
    .from('whatsapp_verifications')
    .update({
      status: 'verified',
      attempts: verif.attempts + 1,
    })
    .eq('id', verif.id);

  // B. Store encrypted number and consent on profiles table
  await supabase
    .from('profiles')
    .update({
      whatsapp_number_encrypted: verif.number_encrypted,
      whatsapp_number_hash: senderHash,
      whatsapp_verified_at: nowIso,
      whatsapp_consent_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', verif.user_id);

  // C. Sync with creator_whatsapp_accounts for assistant / voice note compatibility
  await supabase
    .from('creator_whatsapp_accounts')
    .upsert(
      {
        user_id: verif.user_id,
        phone: normalizedSender,
        is_verified: true,
        is_opted_out: false,
        consent_given_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'user_id' }
    );

  // D. Write to compliance audit log
  await logAuditEvent({
    userId: verif.user_id,
    action: 'update_profile',
    entityType: 'whatsapp_verification',
    entityId: verif.id,
    metadata: {
      action: 'whatsapp_verified',
      maskedPhone: maskPhoneNumber(normalizedSender),
    },
  });

  // E. Send short confirmation reply within 24h service window
  await sendWhatsAppTextMessage(
    normalizedSender,
    `🎉 PayTrail WhatsApp Verification Successful!\n\nYour WhatsApp number is now verified and connected to your PayTrail creator profile.\n\nYou can now send voice notes or text briefs to this chat anytime to automatically log your brand deals.`
  );

  logger.info('WhatsApp number verified and linked successfully', {
    userId: verif.user_id,
    verifId: verif.id,
  });

  return { success: true, action: 'verified', userId: verif.user_id };
}
