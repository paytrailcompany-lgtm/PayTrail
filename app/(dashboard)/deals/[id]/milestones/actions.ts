'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import {
  dealMilestonesSchema,
  type SingleMilestoneInput,
} from '@/lib/validations/milestone';
import { rupeesToPaise } from '@/lib/utils';
import type { MilestoneStatus } from '@/lib/types/database';
import { createSafeActionError } from '@/lib/security/safe-errors';

export type MilestonesActionResult = {
  success?: boolean;
  error?: string;
  refId?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function saveDealMilestonesAction(
  dealId: string,
  milestonesInput: SingleMilestoneInput[]
): Promise<MilestonesActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  // 1. Fetch deal to verify ownership and exact total amount in paise
  const { data: deal, error: dealError } = await supabase
    .from('deals')
    .select('id, total_amount_paise, user_id')
    .eq('id', dealId)
    .eq('user_id', user.id)
    .single();

  if (dealError || !deal) {
    return { error: 'Deal not found or you do not have permission to modify it.' };
  }

  // 2. Validate with Zod
  const validation = dealMilestonesSchema.safeParse({
    dealId,
    dealTotalPaise: deal.total_amount_paise,
    milestones: milestonesInput,
  });

  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: validation.error.issues[0]?.message || 'Validation failed. Check milestone amounts.',
    };
  }

  const { milestones } = validation.data;

  // 3. Check existing milestones to guard against deleting already paid ones
  const { data: existingMilestones } = await supabase
    .from('milestones')
    .select('id, paid_amount_paise, status')
    .eq('deal_id', dealId);

  const existingPaid = (existingMilestones || []).filter(
    (m) => m.paid_amount_paise > 0 || m.status === 'paid'
  );

  const newIds = new Set(milestones.map((m) => m.id).filter(Boolean));
  const wouldDeletePaid = existingPaid.some((m) => !newIds.has(m.id));

  if (wouldDeletePaid) {
    return {
      error: 'Cannot remove milestones that already have recorded payments. Please modify unpaid stages instead.',
    };
  }

  // 4. Delete removed milestones
  if (existingMilestones && existingMilestones.length > 0) {
    const idsToDelete = existingMilestones
      .map((m) => m.id)
      .filter((id) => !newIds.has(id));

    if (idsToDelete.length > 0) {
      const { error: deleteError } = await supabase
        .from('milestones')
        .delete()
        .in('id', idsToDelete)
        .eq('deal_id', dealId);

      if (deleteError) {
        return createSafeActionError('saveDealMilestonesAction:delete', deleteError, 'Unable to remove outdated milestones. Please try again.');
      }
    }
  }

  // 5. Upsert new / updated milestones
  for (const m of milestones) {
    const payload = {
      deal_id: dealId,
      label: m.label,
      custom_label: m.label === 'custom' ? m.customLabel || 'Custom Stage' : null,
      amount_paise: rupeesToPaise(m.amountRupees),
      due_date: m.dueDate,
      status: m.status as MilestoneStatus,
      updated_at: new Date().toISOString(),
    };

    if (m.id) {
      // Update existing
      const { error: updateError } = await supabase
        .from('milestones')
        .update(payload)
        .eq('id', m.id)
        .eq('deal_id', dealId);

      if (updateError) {
        return createSafeActionError('saveDealMilestonesAction:update', updateError, 'Unable to update milestone. Please try again.');
      }
    } else {
      // Insert new
      const { error: insertError } = await supabase
        .from('milestones')
        .insert({
          ...payload,
          paid_amount_paise: 0,
        });

      if (insertError) {
        return createSafeActionError('saveDealMilestonesAction:insert', insertError, 'Unable to save milestone. Please try again.');
      }
    }
  }

  revalidatePath('/deals');
  revalidatePath(`/deals/${dealId}`);
  revalidatePath('/dashboard');
  return { success: true };
}

