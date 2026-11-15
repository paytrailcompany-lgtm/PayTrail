'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { sanitizeAvatarUrl } from '@/lib/security/sanitize';
import { createSafeActionError } from '@/lib/security/safe-errors';
import {
  getPaidSettingsSchema,
  validateHandleString,
  type GetPaidSettingsInput,
} from '@/lib/validations/get-paid';
import { PRICING_PLANS, normalizePlanId } from '@/lib/plans';

export interface GetPaidActionResult {
  success?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

/**
 * Checks whether a given handle is available for the current user.
 */
export async function checkHandleAvailabilityAction(handle: string): Promise<{
  available: boolean;
  reason?: string;
}> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { available: false, reason: 'Authentication required' };
  }

  const validation = validateHandleString(handle);
  if (!validation.valid || !validation.clean) {
    return { available: false, reason: validation.error };
  }

  const cleanHandle = validation.clean;

  // Check if taken by another creator
  const { data: existing, error } = await supabase
    .from('creator_link_pages')
    .select('id, user_id')
    .eq('handle', cleanHandle)
    .maybeSingle();

  if (error) {
    return { available: false, reason: 'Database error checking handle' };
  }

  if (existing && existing.user_id !== user.id) {
    return { available: false, reason: `Handle "@${cleanHandle}" is already taken.` };
  }

  return { available: true };
}

/**
 * Updates the creator's Get Paid Link page settings, rate card, and privacy options.
 */
export async function updateGetPaidSettingsAction(
  input: GetPaidSettingsInput
): Promise<GetPaidActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  // 1. Zod Validation
  const validation = getPaidSettingsSchema.safeParse(input);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please resolve the highlighted validation errors.',
    };
  }

  const data = validation.data;
  const cleanHandle = data.handle.trim().toLowerCase();

  // 2. Verify handle is not taken by another user
  const { data: handleHolder } = await supabase
    .from('creator_link_pages')
    .select('id, user_id')
    .eq('handle', cleanHandle)
    .maybeSingle();

  if (handleHolder && handleHolder.user_id !== user.id) {
    return {
      fieldErrors: {
        handle: [`Handle "@${cleanHandle}" is already claimed by another creator.`],
      },
      error: 'The requested handle is unavailable.',
    };
  }

  // 3. Plan Entitlement Verification for Hide Branding
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single();

  const planId = normalizePlanId(profile?.plan);
  const planLimits = PRICING_PLANS[planId].limits;
  const canHideBranding = planLimits.getPaidPage.customBranding;

  const effectiveHideBranding = canHideBranding ? data.hideBranding : false;

  // 4. Upsert Creator Link Page
  const { error: upsertError } = await supabase
    .from('creator_link_pages')
    .upsert(
      {
        user_id: user.id,
        handle: cleanHandle,
        is_enabled: data.isEnabled,
        display_name: data.displayName.trim(),
        bio: data.bio?.trim() || null,
        avatar_url: data.avatarUrl ? sanitizeAvatarUrl(data.avatarUrl) : null,
        upi_id: data.upiId?.trim() || null,
        show_upi: data.showUpi,
        rate_card: data.rateCard,
        noindex: data.noindex,
        hide_branding: effectiveHideBranding,
      },
      { onConflict: 'user_id' }
    );

  if (upsertError) {
    return createSafeActionError(
      'saveGetPaidSettingsAction',
      upsertError,
      'Failed to save Get Paid page settings. Please try again.'
    );
  }

  revalidatePath('/settings');
  revalidatePath('/settings/get-paid');
  revalidatePath(`/u/${cleanHandle}`);

  return { success: true };
}
