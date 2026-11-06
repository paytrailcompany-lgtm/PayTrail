'use server';

import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import {
  phoneVerificationRequestSchema,
  phoneVerificationConfirmSchema,
  type PhoneVerificationRequestInput,
  type PhoneVerificationConfirmInput,
} from '@/lib/validations/whatsapp';
import { sendWhatsAppTextMessage } from '@/lib/whatsapp/client';
import { normalizePhoneNumber } from '@/lib/whatsapp/message-handler';

export interface WhatsAppActionResult {
  success?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  simulatedCode?: string; // Only provided in development/testing
}

/**
 * Sends a 6-digit verification code to the creator's WhatsApp number.
 */
export async function sendWhatsAppVerificationCodeAction(
  input: PhoneVerificationRequestInput
): Promise<WhatsAppActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const validation = phoneVerificationRequestSchema.safeParse(input);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please enter a valid international phone number.',
    };
  }

  const cleanPhone = normalizePhoneNumber(validation.data.phone);

  // Check if phone is already claimed and verified by another user
  const { data: existingVerified } = await supabase
    .from('creator_whatsapp_accounts')
    .select('id, user_id, is_verified')
    .eq('phone', cleanPhone)
    .eq('is_verified', true)
    .maybeSingle();

  if (existingVerified && existingVerified.user_id !== user.id) {
    return {
      error: 'This WhatsApp number is already linked to another PayTrail account.',
    };
  }

  // Generate secure 6-digit code and hash it
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const codeExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes

  const { error: upsertError } = await supabase
    .from('creator_whatsapp_accounts')
    .upsert(
      {
        user_id: user.id,
        phone: cleanPhone,
        verification_code_hash: codeHash,
        code_expires_at: codeExpiresAt,
        is_verified: false,
      },
      { onConflict: 'user_id' }
    );

  if (upsertError) {
    return { error: `Database error: ${upsertError.message}` };
  }

  // Send verification code via WhatsApp message
  const waResult = await sendWhatsAppTextMessage(
    cleanPhone,
    `Your PayTrail WhatsApp verification code is: ${code}\n\nValid for 10 minutes. Do not share this code with anyone.`
  );

  if (!waResult.success && !waResult.mock) {
    return {
      error: 'Failed to deliver WhatsApp message. Please check the phone number and country code.',
    };
  }

  return {
    success: true,
    // Return simulated code for dev/test when live Meta API is bypassed
    simulatedCode: process.env.NODE_ENV !== 'production' ? code : undefined,
  };
}

/**
 * Confirms the 6-digit verification code, marks phone as verified, and records consent.
 */
export async function confirmWhatsAppVerificationCodeAction(
  input: PhoneVerificationConfirmInput
): Promise<WhatsAppActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const validation = phoneVerificationConfirmSchema.safeParse(input);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please enter a valid 6-digit code and provide consent.',
    };
  }

  const cleanPhone = normalizePhoneNumber(validation.data.phone);
  const inputHash = crypto.createHash('sha256').update(validation.data.code).digest('hex');

  const { data: record, error: fetchError } = await supabase
    .from('creator_whatsapp_accounts')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (fetchError || !record) {
    return { error: 'No verification request found for this account. Please request a new code.' };
  }

  // Check expiration
  if (record.code_expires_at && new Date(record.code_expires_at) < new Date()) {
    return { error: 'Verification code has expired. Please request a new code.' };
  }

  // Check hash match
  if (record.verification_code_hash !== inputHash) {
    return { error: 'Incorrect verification code. Please check and try again.' };
  }

  // Activate account
  const { error: updateError } = await supabase
    .from('creator_whatsapp_accounts')
    .update({
      phone: cleanPhone,
      is_verified: true,
      verification_code_hash: null,
      code_expires_at: null,
      consent_given_at: new Date().toISOString(),
      is_opted_out: false,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', user.id);

  if (updateError) {
    return { error: `Failed to confirm linking: ${updateError.message}` };
  }

  // Send confirmation greeting
  await sendWhatsAppTextMessage(
    cleanPhone,
    '🎉 Your WhatsApp is now connected to PayTrail!\n\nSend a voice note or message anytime to this chat to automatically log a new brand deal.'
  );

  revalidatePath('/settings');
  revalidatePath('/settings/whatsapp');

  return { success: true };
}

/**
 * Unlinks the creator's WhatsApp account.
 */
export async function unlinkWhatsAppAccountAction(): Promise<WhatsAppActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const { error } = await supabase
    .from('creator_whatsapp_accounts')
    .delete()
    .eq('user_id', user.id);

  if (error) {
    return { error: `Failed to unlink account: ${error.message}` };
  }

  revalidatePath('/settings');
  revalidatePath('/settings/whatsapp');

  return { success: true };
}
