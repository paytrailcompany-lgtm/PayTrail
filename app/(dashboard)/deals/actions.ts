'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { dealSchema, transformDealInputToDb } from '@/lib/validations/deal';
import { uuidSchema } from '@/lib/validations/common';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { PRICING_PLANS, normalizePlanId } from '@/lib/plans';
import { createSafeActionError } from '@/lib/security/safe-errors';

export type DealActionResult = {
  success?: boolean;
  dealId?: string;
  error?: string;
  refId?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function createDealAction(formData: FormData): Promise<DealActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const rawData = {
    brandId: formData.get('brandId'),
    campaignName: formData.get('campaignName'),
    deliverables: formData.get('deliverables'),
    amountRupees: formData.get('amountRupees'),
    paymentTermsDays: formData.get('paymentTermsDays'),
    dealDate: formData.get('dealDate'),
    status: formData.get('status') || 'draft',
    notes: formData.get('notes'),
  };

  const validation = dealSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please resolve the highlighted validation errors.',
    };
  }

  // Quota & Brand verification: Run brand existence check, plan check, and active deals count concurrently
  const [brandRes, profileRes, activeDealsRes] = await Promise.all([
    supabase
      .from('brands')
      .select('id')
      .eq('id', validation.data.brandId)
      .single(),
    supabase
      .from('profiles')
      .select('plan')
      .eq('id', user.id)
      .single(),
    supabase
      .from('deals')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .neq('status', 'paid'),
  ]);

  if (brandRes.error || !brandRes.data) {
    return {
      fieldErrors: { brandId: ['The selected brand does not exist.'] },
      error: 'Selected brand could not be verified.',
    };
  }

  const planId = normalizePlanId(profileRes.data?.plan);
  const planLimits = PRICING_PLANS[planId].limits;

  if (typeof planLimits.activeDeals === 'number') {
    const activeDealsCount = activeDealsRes.count;
    if (!activeDealsRes.error && (activeDealsCount ?? 0) >= planLimits.activeDeals) {
      return {
        error: `Active brand deals limit reached (${activeDealsCount}/${planLimits.activeDeals}) for the ${PRICING_PLANS[planId].name} plan. Upgrade your plan to track additional active campaigns.`,
      };
    }
  }

  const dbPayload = transformDealInputToDb(validation.data, user.id);

  const { data, error } = await supabase
    .from('deals')
    .insert(dbPayload)
    .select('id')
    .single();

  if (error) {
    return createSafeActionError('createDealAction', error, 'Unable to save brand deal. Please try again.');
  }

  revalidatePath('/deals');
  revalidatePath('/dashboard');
  return { success: true, dealId: data.id };
}

export async function updateDealAction(
  dealId: string,
  formData: FormData
): Promise<DealActionResult> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(dealId);
  if (!idValidation.success) {
    return { error: 'Invalid Deal ID format.' };
  }
  const cleanDealId = idValidation.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const rawData = {
    brandId: formData.get('brandId'),
    campaignName: formData.get('campaignName'),
    deliverables: formData.get('deliverables'),
    amountRupees: formData.get('amountRupees'),
    paymentTermsDays: formData.get('paymentTermsDays'),
    dealDate: formData.get('dealDate'),
    status: formData.get('status') || 'draft',
    notes: formData.get('notes'),
  };

  const validation = dealSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please resolve the highlighted validation errors.',
    };
  }

  const dbPayload = transformDealInputToDb(validation.data, user.id);

  const { error } = await supabase
    .from('deals')
    .update({
      brand_id: dbPayload.brand_id,
      campaign_name: dbPayload.campaign_name,
      deliverables: dbPayload.deliverables,
      total_amount_paise: dbPayload.total_amount_paise,
      payment_terms_days: dbPayload.payment_terms_days,
      deal_date: dbPayload.deal_date,
      status: dbPayload.status,
      notes: dbPayload.notes,
      updated_at: new Date().toISOString(),
    })
    .eq('id', cleanDealId)
    .eq('user_id', user.id);

  if (error) {
    return createSafeActionError('updateDealAction', error, 'Unable to update brand deal. Please try again.');
  }

  revalidatePath('/deals');
  revalidatePath(`/deals/${cleanDealId}`);
  revalidatePath('/dashboard');
  return { success: true };
}

export async function deleteDealAction(dealId: string): Promise<DealActionResult> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(dealId);
  if (!idValidation.success) {
    return { error: 'Invalid Deal ID format.' };
  }
  const cleanDealId = idValidation.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const { error } = await supabase
    .from('deals')
    .delete()
    .eq('id', cleanDealId)
    .eq('user_id', user.id);

  if (error) {
    return createSafeActionError('deleteDealAction', error, 'Unable to delete brand deal. Please try again.');
  }

  revalidatePath('/deals');
  revalidatePath('/dashboard');
  return { success: true };
}

