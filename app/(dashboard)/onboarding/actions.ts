'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { onboardingSchema } from '@/lib/validations/profile';
import {
  encryptPan,
  encryptGstin,
  encryptBankDetails,
} from '@/lib/security/encryption';
import { logAuditEvent } from '@/lib/audit';
import type { Json } from '@/lib/types/database';
import { createSafeActionError } from '@/lib/security/safe-errors';

export type OnboardingActionResult = {
  error?: string;
  refId?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
};

export async function completeOnboardingAction(
  prevState: OnboardingActionResult | null,
  formData: FormData
): Promise<OnboardingActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const rawData = {
    fullName: formData.get('fullName'),
    handle: formData.get('handle'),
    businessName: formData.get('businessName'),
    pan: formData.get('pan'),
    gstin: formData.get('gstin'),
    address: formData.get('address'),
    upiId: formData.get('upiId'),
    accountNumber: formData.get('accountNumber'),
    ifscCode: formData.get('ifscCode'),
    bankName: formData.get('bankName'),
    beneficiaryName: formData.get('beneficiaryName'),
  };

  const validation = onboardingSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please resolve the highlighted fields to complete setup.',
    };
  }

  const data = validation.data;

  // Build bank_details jsonb if provided
  const bankDetails =
    data.accountNumber && data.ifscCode
      ? {
          account_number: data.accountNumber,
          ifsc_code: data.ifscCode,
          bank_name: data.bankName || '',
          beneficiary_name: data.beneficiaryName || data.fullName,
        }
      : null;

  // 1. Encrypt sensitive financial identifiers before database storage
  const encryptedPan = encryptPan(data.pan) || '';
  const encryptedGstin = data.gstin ? encryptGstin(data.gstin) : null;
  const encryptedBankDetails = encryptBankDetails(bankDetails);

  // 2. Update or upsert profile
  const { error: profileError } = await supabase
    .from('profiles')
    .upsert({
      id: user.id,
      full_name: data.fullName,
      handle: data.handle,
      business_name: data.businessName,
      pan: encryptedPan,
      gstin: encryptedGstin,
      address: data.address,
      upi_id: data.upiId,
      bank_details: encryptedBankDetails as unknown as Json,
      plan: 'free',
      timezone: 'Asia/Kolkata',
      onboarding_completed: true,
      is_adult_confirmed: true,
      accepted_privacy_version: '1.0.0',
      accepted_terms_version: '1.0.0',
      updated_at: new Date().toISOString(),
    });

  if (profileError) {
    if (profileError.message.includes('profiles_handle_key')) {
      return {
        fieldErrors: {
          handle: ['This handle is already taken. Please choose another.'],
        },
        error: 'The creator handle you selected is already in use.',
      };
    }
    return createSafeActionError('completeOnboardingAction', profileError, 'Unable to save profile. Please try again.');
  }

  // 2. Provision default reminder rule if none exists
  const { data: existingRules } = await supabase
    .from('reminder_rules')
    .select('id')
    .eq('user_id', user.id)
    .limit(1);

  if (!existingRules || existingRules.length === 0) {
    const defaultSteps = [
      { offset_days: -3, channel: 'email', template_id: 'upcoming_due_3d' },
      { offset_days: 0, channel: 'email', template_id: 'due_today' },
      { offset_days: 3, channel: 'email', template_id: 'overdue_3d' },
      { offset_days: 7, channel: 'email', template_id: 'overdue_7d' },
      { offset_days: 14, channel: 'email', template_id: 'overdue_14d' },
    ];

    await supabase.from('reminder_rules').insert({
      user_id: user.id,
      name: 'Default Brand Deal Cadence',
      steps: defaultSteps,
      is_default: true,
    });
  }

  // Record audit event for onboarding completion
  await logAuditEvent({
    userId: user.id,
    action: 'update_profile',
    entityType: 'profile',
    entityId: user.id,
    metadata: {
      onboarding: true,
      hasPan: Boolean(encryptedPan),
      hasGstin: Boolean(encryptedGstin),
      hasBank: Boolean(encryptedBankDetails),
    },
  });

  redirect('/dashboard');
}

