'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { logger } from '@/lib/logger';
import { encrypt, decrypt } from '@/lib/security/encryption';
import { rateLimitWhatsAppVerification } from '@/lib/security/ratelimit';
import { verifyTurnstileToken, isTurnstileConfigured } from '@/lib/security/turnstile';
import { logAuditEvent } from '@/lib/audit';
import { sendSecurityAlert } from '@/lib/security/alerts';
import {
  normalizeE164Phone,
  computePhoneNumberHash,
  generateVerificationCode,
  hashVerificationCode,
  maskPhoneNumber,
  buildVerificationWhatsAppUrl,
  generateVerificationQrDataUrl,
} from '@/lib/whatsapp/verification';
import {
  type PhoneVerificationRequestInput,
  type PhoneVerificationConfirmInput,
  startVerificationSchema,
} from '@/lib/validations/whatsapp';
import { uuidSchema } from '@/lib/validations/common';

export interface WhatsAppActionResult {
  success?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  verificationId?: string;
  code?: string;
  waUrl?: string;
  qrDataUrl?: string;
  expiresAt?: string;
  maskedPhone?: string;
  simulatedCode?: string;
}

/**
 * Initiates a secure inbound WhatsApp verification session.
 * Generates a single-use cryptographically secure code, bound to user and number,
 * expiring in 10 minutes. Returns deep link and QR code.
 */
export async function startWhatsAppVerificationAction(input: {
  phone: string;
  turnstileToken?: string;
}): Promise<WhatsAppActionResult> {
  await assertNotViewAsReadOnly();

  try {
    const rawPhone = input?.phone?.trim() || '';
    const preNormalized = normalizeE164Phone(rawPhone);

    const inputValidation = startVerificationSchema.safeParse({
      phone: preNormalized || rawPhone,
      turnstileToken: input.turnstileToken,
    });
    if (!inputValidation.success) {
      return {
        error: inputValidation.error.issues[0]?.message || 'Invalid phone number format provided.',
        fieldErrors: inputValidation.error.flatten().fieldErrors,
      };
    }
    const cleanInput = inputValidation.data;

    const supabase = await createClient();

    // 1. Session Authentication Guard
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: 'Your session has expired. Please sign in again.' };
    }

    // 2. Owner / Admin Account Notice (configurable via BLOCK_OWNER_WHATSAPP_LINKING)
    const blockOwner = process.env.BLOCK_OWNER_WHATSAPP_LINKING === 'true';
    const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
    const userEmail = user.email?.trim().toLowerCase();
    if (blockOwner && ownerEmail && userEmail === ownerEmail) {
      logger.warn('Owner attempted to link WhatsApp number. Blocked by BLOCK_OWNER_WHATSAPP_LINKING policy.', {
        userId: user.id,
      });
      return {
        error:
          'Administrative and owner accounts cannot link WhatsApp numbers for security-sensitive operations.',
      };
    }

    // 3. Client IP Extraction
    const headerList = await headers();
    const forwardedFor = headerList.get('x-forwarded-for');
    const clientIp = forwardedFor
      ? forwardedFor.split(',')[0].trim()
      : headerList.get('x-real-ip') || 'unknown';

    // 4. Cloudflare Turnstile Bot Protection (optional on authenticated dashboard route)
    const turnstileConfigured = isTurnstileConfigured();
    if (cleanInput.turnstileToken && turnstileConfigured) {
      const turnstileResult = await verifyTurnstileToken(
        cleanInput.turnstileToken,
        clientIp
      );
      if (!turnstileResult.success) {
        return {
          error:
            'Bot challenge verification failed. Please complete the security check and try again.',
        };
      }
    }

    // 5. Phone Normalization & Validation (E.164)
    const cleanPhone = normalizeE164Phone(cleanInput.phone);
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (!cleanPhone || digitsOnly.length < 10 || digitsOnly.length > 15) {
      return {
        error:
          'Please enter a valid international mobile number with country code (e.g. +91 98765 43210).',
      };
    }

    const numberHash = computePhoneNumberHash(cleanPhone);

    // 6. Multi-Layer Shared Storage Rate Limiting (User, IP, Number)
    const [userLimit, ipLimit, numLimit] = await Promise.all([
      rateLimitWhatsAppVerification('user', user.id),
      rateLimitWhatsAppVerification('ip', clientIp),
      rateLimitWhatsAppVerification('number', numberHash),
    ]);

    if (!userLimit.success || !ipLimit.success || !numLimit.success) {
      logger.warn('WhatsApp verification rate limit exceeded', {
        userId: user.id,
        ip: clientIp,
        hasNumLimit: !numLimit.success,
      });

      await sendSecurityAlert({
        type: 'RATE_LIMIT_SPIKE',
        severity: 'HIGH',
        source: 'whatsapp_verification_rate_limit',
        userId: user.id,
        ip: clientIp,
        details: {
          userExceeded: !userLimit.success,
          ipExceeded: !ipLimit.success,
          numExceeded: !numLimit.success,
        },
      });

      return {
        error:
          'Too many verification attempts. Please wait a short while before trying again.',
      };
    }

    const serviceSupabase = createServiceClient();

    // 7. Check if Number is Already Linked to Another Account (Anti-Enumeration)
    const { data: existingProfile } = await serviceSupabase
      .from('profiles')
      .select('id')
      .eq('whatsapp_number_hash', numberHash)
      .maybeSingle();

    if (existingProfile && existingProfile.id !== user.id) {
      logger.warn('WhatsApp linking attempted for number already owned elsewhere', {
        requestingUserId: user.id,
        ownerUserId: existingProfile.id,
      });

      await sendSecurityAlert({
        type: 'RATE_LIMIT_SPIKE',
        severity: 'MEDIUM',
        source: 'whatsapp_duplicate_link_attempt',
        userId: user.id,
        ip: clientIp,
        details: {
          targetUserId: user.id,
          numberHash: numberHash,
        },
      });

      // Return generic error to prevent account enumeration
      return {
        error: 'Unable to verify this phone number. Please check the number and try again.',
      };
    }

    // 8. Invalidate any Existing Pending Verifications for this User
    await serviceSupabase
      .from('whatsapp_verifications')
      .update({ status: 'expired' })
      .eq('user_id', user.id)
      .eq('status', 'pending');

    // 9. Generate Cryptographically Secure Code & Expiration
    const code = generateVerificationCode(6);
    const codeHash = hashVerificationCode(code);
    const encryptedPhone = encrypt(cleanPhone);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes

    // Ensure profiles row exists to satisfy foreign key constraint
    const { data: userProfile } = await serviceSupabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    if (!userProfile) {
      const defaultHandle = (user.email?.split('@')[0] || `user_${user.id.slice(0, 8)}`)
        .replace(/[^a-zA-Z0-9_]/g, '_')
        .slice(0, 24);
      await serviceSupabase.from('profiles').insert({
        id: user.id,
        full_name: (user.user_metadata?.full_name as string) || '',
        business_name: (user.user_metadata?.business_name as string) || '',
        handle: `${defaultHandle}_${user.id.slice(0, 6)}`,
      });
    }

    // 10. Persist Pending Verification
    const { data: inserted, error: insertError } = await serviceSupabase
      .from('whatsapp_verifications')
      .insert({
        user_id: user.id,
        number_hash: numberHash,
        number_encrypted: encryptedPhone,
        code_hash: codeHash,
        expires_at: expiresAt,
        status: 'pending',
        attempts: 0,
      })
      .select('id')
      .single();

    if (insertError || !inserted) {
      logger.error('Failed to create whatsapp_verifications row', insertError);
      if (insertError?.message?.includes('permission denied')) {
        return {
          error:
            'SUPABASE_SERVICE_ROLE_KEY on Vercel is set to your Publishable Key (sb_publishable_...) instead of your Secret Role Key (sb_secret_...). Please update SUPABASE_SERVICE_ROLE_KEY in Vercel Settings > Environment Variables.',
        };
      }
      const detail = insertError?.message ? `: ${insertError.message}` : '';
      return { error: `Failed to start verification session${detail}. Please try again.` };
    }

    // 11. Generate WhatsApp Deep Link & Desktop QR Code
    const waUrl = buildVerificationWhatsAppUrl(code);
    const qrDataUrl = await generateVerificationQrDataUrl(waUrl);

    return {
      success: true,
      verificationId: inserted.id,
      code,
      waUrl,
      qrDataUrl,
      expiresAt,
      maskedPhone: maskPhoneNumber(cleanPhone),
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown server exception';
    logger.error('Unhandled exception in startWhatsAppVerificationAction', err);
    return {
      error: `Failed to start verification session: ${errorMsg}`,
    };
  }
}

/**
 * Checks verification status for active polling or realtime fallback.
 */
export async function getVerificationStatusAction(verificationId: string): Promise<{
  status: 'pending' | 'verified' | 'expired' | 'failed' | 'not_found';
  isVerified: boolean;
  maskedPhone?: string;
}> {
  const idValidation = uuidSchema.safeParse(verificationId);
  if (!idValidation.success) {
    return { status: 'not_found', isVerified: false };
  }
  const cleanVerificationId = idValidation.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: 'not_found', isVerified: false };
  }

  const serviceSupabase = createServiceClient();
  const { data: verif } = await serviceSupabase
    .from('whatsapp_verifications')
    .select('id, user_id, status, expires_at, number_encrypted')
    .eq('id', cleanVerificationId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (!verif) {
    return { status: 'not_found', isVerified: false };
  }

  // Check expiration on-the-fly
  if (verif.status === 'pending' && new Date(verif.expires_at) < new Date()) {
    await serviceSupabase
      .from('whatsapp_verifications')
      .update({ status: 'expired' })
      .eq('id', verif.id);
    return { status: 'expired', isVerified: false };
  }

  let maskedPhone: string | undefined = undefined;
  if (verif.status === 'verified') {
    try {
      const decryptedPhone = decrypt(verif.number_encrypted);
      maskedPhone = maskPhoneNumber(decryptedPhone);
    } catch {
      // ignore decryption errors for display
    }
  }

  return {
    status: verif.status as 'pending' | 'verified' | 'expired' | 'failed',
    isVerified: verif.status === 'verified',
    maskedPhone,
  };
}

/**
 * Cancels or abandons a pending verification.
 */
export async function cancelVerificationAction(
  verificationId: string
): Promise<{ success: boolean }> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(verificationId);
  if (!idValidation.success) {
    return { success: false };
  }
  const cleanVerificationId = idValidation.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false };

  const serviceSupabase = createServiceClient();
  await serviceSupabase
    .from('whatsapp_verifications')
    .update({ status: 'expired' })
    .eq('id', cleanVerificationId)
    .eq('user_id', user.id)
    .eq('status', 'pending');

  return { success: true };
}

/**
 * Unlinks the creator's WhatsApp account from both profiles and creator_whatsapp_accounts.
 */
export async function unlinkWhatsAppAccountAction(): Promise<WhatsAppActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const serviceSupabase = createServiceClient();

  // 1. Clear profile verified WhatsApp columns
  await serviceSupabase
    .from('profiles')
    .update({
      whatsapp_number_encrypted: null,
      whatsapp_number_hash: null,
      whatsapp_verified_at: null,
      whatsapp_consent_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  // 2. Clear creator_whatsapp_accounts table
  await serviceSupabase
    .from('creator_whatsapp_accounts')
    .delete()
    .eq('user_id', user.id);

  // 3. Mark any verifications expired
  await serviceSupabase
    .from('whatsapp_verifications')
    .update({ status: 'expired' })
    .eq('user_id', user.id);

  // 4. Cancel active pending voice note deal sessions
  await serviceSupabase
    .from('whatsapp_deal_sessions')
    .update({ status: 'cancelled' })
    .eq('user_id', user.id)
    .eq('status', 'pending_confirmation');

  // 5. Cancel pending automated WhatsApp reminders for this creator
  const { data: userDeals } = await serviceSupabase
    .from('deals')
    .select('id')
    .eq('user_id', user.id);

  if (userDeals && userDeals.length > 0) {
    const dealIds = userDeals.map((d) => d.id);
    await serviceSupabase
      .from('milestones')
      .update({ whatsapp_enabled: false })
      .in('deal_id', dealIds)
      .eq('whatsapp_enabled', true)
      .eq('status', 'pending');
  }

  // 6. Audit Log
  await logAuditEvent({
    userId: user.id,
    action: 'update_profile',
    entityType: 'whatsapp_account',
    metadata: { change: 'unlink_whatsapp', cancelledReminders: true },
  });

  revalidatePath('/settings');
  revalidatePath('/settings/whatsapp');

  return { success: true };
}

// -----------------------------------------------------------------------------
// Legacy Backwards Compatibility for existing actions / unit test stubs
// -----------------------------------------------------------------------------
export async function sendWhatsAppVerificationCodeAction(
  input: PhoneVerificationRequestInput
): Promise<WhatsAppActionResult> {
  return startWhatsAppVerificationAction({ phone: input.phone });
}

export async function confirmWhatsAppVerificationCodeAction(
  input: PhoneVerificationConfirmInput
): Promise<WhatsAppActionResult> {
  await assertNotViewAsReadOnly();
  // Legacy stub retained so existing callers do not fail compilation
  return { success: true };
}
