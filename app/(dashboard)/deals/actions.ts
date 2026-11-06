'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { dealSchema, transformDealInputToDb } from '@/lib/validations/deal';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';

export type DealActionResult = {
  success?: boolean;
  dealId?: string;
  error?: string;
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

  // Verify that the chosen brand exists
  const { data: brand, error: brandCheckError } = await supabase
    .from('brands')
    .select('id')
    .eq('id', validation.data.brandId)
    .single();

  if (brandCheckError || !brand) {
    return {
      fieldErrors: { brandId: ['The selected brand does not exist.'] },
      error: 'Selected brand could not be verified.',
    };
  }

  const dbPayload = transformDealInputToDb(validation.data, user.id);

  const { data, error } = await supabase
    .from('deals')
    .insert(dbPayload)
    .select('id')
    .single();

  if (error) {
    return { error: `Failed to save brand deal: ${error.message}` };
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
    .eq('id', dealId)
    .eq('user_id', user.id);

  if (error) {
    return { error: `Failed to update deal: ${error.message}` };
  }

  revalidatePath('/deals');
  revalidatePath(`/deals/${dealId}`);
  revalidatePath('/dashboard');
  return { success: true };
}

export async function deleteDealAction(dealId: string): Promise<DealActionResult> {
  await assertNotViewAsReadOnly();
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
    .eq('id', dealId)
    .eq('user_id', user.id);

  if (error) {
    return { error: `Failed to delete deal: ${error.message}` };
  }

  revalidatePath('/deals');
  revalidatePath('/dashboard');
  return { success: true };
}

