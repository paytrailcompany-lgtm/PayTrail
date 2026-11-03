'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { Json, BankDetails } from '@/lib/types/database';
import {
  profileSettingsSchema,
  taxAndBankSettingsSchema,
  reminderRulesSettingsSchema,
  type ReminderStepConfig,
} from '@/lib/validations/settings';

export type SettingsActionResult = {
  success?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

/**
 * Updates creator identity, business, and address details
 */
export async function updateProfileSettingsAction(
  formData: FormData
): Promise<SettingsActionResult> {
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
    return { error: `Failed to update profile: ${updateError.message}` };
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

  const bankDetails: BankDetails | null =
    data.accountNumber || data.ifsc
      ? {
          account_number: data.accountNumber || '',
          ifsc_code: data.ifsc || '',
          bank_name: data.bankName || '',
          beneficiary_name: data.beneficiaryName || '',
        }
      : null;

  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      pan: data.pan,
      gstin: data.gstin ? data.gstin : null,
      upi_id: data.upiId,
      bank_details: bankDetails,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (updateError) {
    return { error: `Failed to update tax & bank details: ${updateError.message}` };
  }

  revalidatePath('/settings');
  revalidatePath('/dashboard');
  revalidatePath('/invoices');

  return { success: true, message: 'Tax identification and banking coordinates saved.' };
}

/**
 * Customizes automated reminder follow-up steps for the creator
 */
export async function updateReminderRulesAction(
  steps: ReminderStepConfig[]
): Promise<SettingsActionResult> {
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
      return { error: `Failed to update schedule: ${updateError.message}` };
    }
  } else {
    const { error: insertError } = await supabase.from('reminder_rules').insert({
      user_id: user.id,
      name: 'Default Creator Cadence',
      steps: validatedSteps as unknown as Json,
      is_default: true,
    });

    if (insertError) {
      return { error: `Failed to save schedule: ${insertError.message}` };
    }
  }

  revalidatePath('/settings');
  return { success: true, message: 'Automated reminder schedule updated successfully.' };
}
