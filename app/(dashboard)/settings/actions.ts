'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import type { Json, BankDetails } from '@/lib/types/database';
import {
  profileSettingsSchema,
  taxAndBankSettingsSchema,
  reminderRulesSettingsSchema,
  themePreferenceSchema,
  MASKED_PAN_REGEX,
  MASKED_ACCOUNT_REGEX,
  type ReminderStepConfig,
} from '@/lib/validations/settings';
import {
  encryptPan,
  safeDecryptPan,
  encryptGstin,
  safeDecryptGstin,
  encryptBankDetails,
  safeDecryptBankDetails,
} from '@/lib/security/encryption';
import { logAuditEvent } from '@/lib/audit';
import { createSafeActionError } from '@/lib/security/safe-errors';

export type SettingsActionResult = {
  success?: boolean;
  message?: string;
  error?: string;
  refId?: string;
  fieldErrors?: Record<string, string[]>;
};

/**
 * Updates creator identity, business, and address details
 */
export async function updateProfileSettingsAction(
  formData: FormData
): Promise<SettingsActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required.' };
  }

  const raw = {
    fullName: (formData.get('fullName') as string) || '',
    handle: (formData.get('handle') as string) || '',
    businessName: (formData.get('businessName') as string) || '',
    address: (formData.get('address') as string) || '',
    timezone: (formData.get('timezone') as string) || 'Asia/Kolkata',
  };

  const parsed = profileSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0]?.toString() || 'form';
      if (!fieldErrors[field]) fieldErrors[field] = [];
      fieldErrors[field].push(issue.message);
    }
    return { error: 'Please correct the highlighted fields.', fieldErrors };
  }

  const data = parsed.data;

  // Check if handle is already taken by another creator
  const { data: existingHandle } = await supabase
    .from('profiles')
    .select('id')
    .eq('handle', data.handle)
    .neq('id', user.id)
    .maybeSingle();

  if (existingHandle) {
    return {
      error: `The handle @${data.handle} is already claimed by another creator.`,
      fieldErrors: { handle: [`@${data.handle} is unavailable.`] },
    };
  }

  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      full_name: data.fullName,
      handle: data.handle,
      business_name: data.businessName,
      address: data.address,
      timezone: data.timezone,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (updateError) {
    return createSafeActionError('updateProfileSettingsAction', updateError, 'Unable to update profile. Please try again.');
  }

  revalidatePath('/settings');
  revalidatePath('/dashboard');
  revalidatePath('/invoices');
  revalidatePath('/deals');

  return { success: true, message: 'Profile & business settings saved successfully.' };
}

/**
 * Updates Indian PAN, GSTIN, UPI ID, and direct bank settlement details
 */
export async function updateTaxAndBankSettingsAction(
  formData: FormData
): Promise<SettingsActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required.' };
  }

  const raw = {
    pan: (formData.get('pan') as string) || '',
    gstin: (formData.get('gstin') as string) || '',
    upiId: (formData.get('upiId') as string) || '',
    accountNumber: (formData.get('accountNumber') as string) || '',
    ifsc: (formData.get('ifsc') as string) || '',
    bankName: (formData.get('bankName') as string) || '',
    beneficiaryName: (formData.get('beneficiaryName') as string) || '',
  };

  const parsed = taxAndBankSettingsSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0]?.toString() || 'form';
      if (!fieldErrors[field]) fieldErrors[field] = [];
      fieldErrors[field].push(issue.message);
    }
    return { error: 'Please correct the highlighted tax or bank fields.', fieldErrors };
  }

  const data = parsed.data;

  // Fetch current profile to handle preserved masked values
  const { data: currentProfile } = await supabase
    .from('profiles')
    .select('pan, gstin, bank_details')
    .eq('id', user.id)
    .single();

  // 1. Resolve PAN (if masked, preserve existing encrypted PAN; otherwise encrypt new PAN)
  let resolvedPan = currentProfile?.pan || '';
  if (data.pan && !MASKED_PAN_REGEX.test(data.pan)) {
    resolvedPan = encryptPan(data.pan) || '';
  }

  // 2. Resolve GSTIN
  let resolvedGstin = currentProfile?.gstin || null;
  if (data.gstin !== undefined) {
    resolvedGstin = data.gstin ? encryptGstin(data.gstin) : null;
  }

  // 3. Resolve Bank Details
  let resolvedBankDetails: BankDetails | null = null;
  const { value: currentBank } = safeDecryptBankDetails(currentProfile?.bank_details);

  const hasBankInput = data.accountNumber || data.ifsc || data.bankName || data.beneficiaryName;
  if (hasBankInput) {
    let resolvedAccount = data.accountNumber || '';
    if (data.accountNumber && MASKED_ACCOUNT_REGEX.test(data.accountNumber)) {
      // User kept existing masked account number
      resolvedAccount = currentBank?.account_number || '';
    }

    resolvedBankDetails = {
      account_number: resolvedAccount,
      ifsc_code: data.ifsc || currentBank?.ifsc_code || '',
      bank_name: data.bankName || currentBank?.bank_name || '',
      beneficiary_name: data.beneficiaryName || currentBank?.beneficiary_name || '',
    };
  }

  const encryptedBank = encryptBankDetails(resolvedBankDetails);

  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      pan: resolvedPan,
      gstin: resolvedGstin,
      upi_id: data.upiId,
      bank_details: encryptedBank as unknown as Json,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (updateError) {
    return createSafeActionError('updateTaxAndBankSettingsAction', updateError, 'Unable to update tax & bank details. Please try again.');
  }

  // Record audit log for security & compliance
  await logAuditEvent({
    userId: user.id,
    action: 'update_tax_and_bank',
    entityType: 'profile',
    entityId: user.id,
    metadata: {
      hasPan: Boolean(resolvedPan),
      hasGstin: Boolean(resolvedGstin),
      hasBank: Boolean(resolvedBankDetails?.account_number),
      hasUpi: Boolean(data.upiId),
    },
  });

  revalidatePath('/settings');
  revalidatePath('/dashboard');
  revalidatePath('/invoices');

  return { success: true, message: 'Tax identification and banking coordinates saved securely.' };
}

/**
 * Reveals an encrypted sensitive field (PAN or Bank Account)
 * and records an immutable audit log entry.
 */
export async function revealSensitiveFieldAction(
  field: 'pan' | 'account_number' | 'gstin'
): Promise<{ success: boolean; value?: string; error?: string }> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required.' };
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('pan, gstin, bank_details')
    .eq('id', user.id)
    .single();

  if (error || !profile) {
    return { success: false, error: 'Creator profile record not found.' };
  }

  let value = '';
  const undecryptableMessage =
    'Saved credential could not be decrypted with the current encryption key. Please re-enter and save it.';

  if (field === 'pan') {
    const panResult = safeDecryptPan(profile.pan);
    if (panResult.undecryptable) {
      return { success: false, error: undecryptableMessage };
    }
    value = panResult.value || '';
    await logAuditEvent({
      userId: user.id,
      action: 'reveal_pan',
      entityType: 'profile',
      entityId: user.id,
      metadata: { field: 'pan' },
    });
  } else if (field === 'account_number') {
    const bankResult = safeDecryptBankDetails(profile.bank_details);
    if (bankResult.undecryptable) {
      return { success: false, error: undecryptableMessage };
    }
    value = bankResult.value?.account_number || '';
    await logAuditEvent({
      userId: user.id,
      action: 'reveal_bank_details',
      entityType: 'profile',
      entityId: user.id,
      metadata: { field: 'bank_account_number' },
    });
  } else if (field === 'gstin') {
    const gstinResult = safeDecryptGstin(profile.gstin);
    if (gstinResult.undecryptable) {
      return { success: false, error: undecryptableMessage };
    }
    value = gstinResult.value || '';
  }

  return { success: true, value };
}

/**
 * Customizes automated reminder follow-up steps for the creator
 */
export async function updateReminderRulesAction(
  steps: ReminderStepConfig[]
): Promise<SettingsActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required.' };
  }

  const parsed = reminderRulesSettingsSchema.safeParse({
    name: 'Default Creator Cadence',
    steps,
  });

  if (!parsed.success) {
    return { error: 'Invalid reminder schedule configuration.' };
  }

  const validatedSteps = parsed.data.steps;

  // Check for existing default rule
  const { data: existingRule } = await supabase
    .from('reminder_rules')
    .select('id')
    .eq('user_id', user.id)
    .eq('is_default', true)
    .maybeSingle();

  if (existingRule) {
    const { error: updateError } = await supabase
      .from('reminder_rules')
      .update({
        steps: validatedSteps as unknown as Json,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingRule.id);

    if (updateError) {
      return createSafeActionError('updateReminderScheduleAction:update', updateError, 'Unable to update schedule. Please try again.');
    }
  } else {
    const { error: insertError } = await supabase.from('reminder_rules').insert({
      user_id: user.id,
      name: 'Default Creator Cadence',
      steps: validatedSteps as unknown as Json,
      is_default: true,
    });

    if (insertError) {
      return createSafeActionError('updateReminderScheduleAction:insert', insertError, 'Unable to save schedule. Please try again.');
    }
  }

  revalidatePath('/settings');
  return { success: true, message: 'Automated reminder schedule updated successfully.' };
}

/**
 * Updates creator theme preference in profiles table
 */
export async function updateThemePreferenceAction(
  theme: unknown
): Promise<SettingsActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required.' };
  }

  const parsed = themePreferenceSchema.safeParse(theme);
  if (!parsed.success) {
    return { error: 'Invalid theme preference. Must be system, light, or dark.' };
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      theme_preference: parsed.data,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (error) {
    return createSafeActionError('updateThemePreferenceAction', error, 'Unable to save theme preference. Please try again.');
  }

  revalidatePath('/settings');
  return { success: true, message: `Theme preference updated to ${parsed.data}.` };
}

