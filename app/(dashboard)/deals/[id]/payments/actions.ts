'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { uuidSchema } from '@/lib/validations/common';
import {
  recordPaymentSchema,
  disputeSchema,
} from '@/lib/validations/payment';
import { rupeesToPaise } from '@/lib/utils';
import {
  deriveMilestoneStatus,
  deriveDealStatus,
  getTodayDateString,
} from '@/lib/status-derivation';
import type { PaymentMethod } from '@/lib/types/database';
import { createSafeActionError } from '@/lib/security/safe-errors';

export type PaymentActionResult = {
  success?: boolean;
  paymentId?: string;
  error?: string;
  refId?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function recordPaymentAction(formData: FormData): Promise<PaymentActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const rawData = {
    milestoneId: formData.get('milestoneId'),
    dealId: formData.get('dealId'),
    amountRupees: formData.get('amountRupees'),
    paidOn: formData.get('paidOn'),
    method: formData.get('method') || 'bank_transfer',
    reference: formData.get('reference'),
    notes: formData.get('notes'),
  };

  const validation = recordPaymentSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please resolve the highlighted validation errors.',
    };
  }

  const { milestoneId, dealId, amountRupees, paidOn, method, reference, notes } = validation.data;
  const paymentAmountPaise = rupeesToPaise(amountRupees);

  // 1. Verify deal ownership and get milestone details
  const { data: milestone, error: milestoneError } = await supabase
    .from('milestones')
    .select(`
      id,
      deal_id,
      amount_paise,
      paid_amount_paise,
      due_date,
      status,
      deals (
        id,
        user_id,
        status
      )
    `)
    .eq('id', milestoneId)
    .single();

  if (milestoneError || !milestone || (milestone.deals as unknown as { user_id: string })?.user_id !== user.id) {
    return { error: 'Milestone not found or you do not have permission to log payments for it.' };
  }

  // 2. Insert payment record into payments table
  const { data: paymentRecord, error: paymentInsertError } = await supabase
    .from('payments')
    .insert({
      user_id: user.id,
      milestone_id: milestoneId,
      amount_paise: paymentAmountPaise,
      paid_on: paidOn,
      method: method as PaymentMethod,
      reference: reference || null,
      notes: notes || null,
    })
    .select('id')
    .single();

  if (paymentInsertError) {
    return createSafeActionError('recordPaymentAction:insert', paymentInsertError, 'Unable to record payment. Please try again.');
  }

  // 3. Compute new milestone paid amount and auto-derive milestone status
  const newPaidAmountPaise = milestone.paid_amount_paise + paymentAmountPaise;
  const isFullyPaid = newPaidAmountPaise >= milestone.amount_paise;
  const today = getTodayDateString();

  const newMilestoneStatus = deriveMilestoneStatus(
    {
      amount_paise: milestone.amount_paise,
      paid_amount_paise: newPaidAmountPaise,
      due_date: milestone.due_date,
      is_disputed: false, // recording payment clears dispute
    },
    today
  );

  const { error: milestoneUpdateError } = await supabase
    .from('milestones')
    .update({
      paid_amount_paise: newPaidAmountPaise,
      status: newMilestoneStatus,
      paid_at: isFullyPaid ? new Date().toISOString() : milestone.status === 'paid' ? undefined : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', milestoneId);

  if (milestoneUpdateError) {
    return createSafeActionError('recordPaymentAction:updateMilestone', milestoneUpdateError, 'Unable to update milestone balance. Please try again.');
  }

  // 4. Fetch all milestones for this deal and auto-derive parent deal status
  const { data: allMilestones } = await supabase
    .from('milestones')
    .select('id, amount_paise, paid_amount_paise, due_date, status')
    .eq('deal_id', dealId);

  if (allMilestones) {
    const parentDeal = milestone.deals as unknown as { status: string };
    const newDealStatus = deriveDealStatus(
      {
        milestones: allMilestones.map((m) =>
          m.id === milestoneId
            ? { ...m, paid_amount_paise: newPaidAmountPaise, status: newMilestoneStatus }
            : m
        ),
      },
      parentDeal.status as unknown as import('@/lib/types/database').DealStatus,
      today
    );

    await supabase
      .from('deals')
      .update({
        status: newDealStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', dealId);
  }

  revalidatePath('/deals');
  revalidatePath(`/deals/${dealId}`);
  revalidatePath('/dashboard');
  return { success: true, paymentId: paymentRecord.id };
}

export async function markMilestoneDisputedAction(formData: FormData): Promise<PaymentActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const rawData = {
    milestoneId: formData.get('milestoneId'),
    dealId: formData.get('dealId'),
    reason: formData.get('reason'),
  };

  const validation = disputeSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please enter a valid reason for the dispute.',
    };
  }

  const { milestoneId, dealId, reason } = validation.data;

  // 1. Verify deal ownership
  const { data: deal } = await supabase
    .from('deals')
    .select('id, user_id')
    .eq('id', dealId)
    .eq('user_id', user.id)
    .single();

  if (!deal) {
    return { error: 'Deal not found or unauthorized.' };
  }

  // 2. Update milestone status to 'disputed'
  const { error: milestoneError } = await supabase
    .from('milestones')
    .update({
      status: 'disputed',
      updated_at: new Date().toISOString(),
    })
    .eq('id', milestoneId)
    .eq('deal_id', dealId);

  if (milestoneError) {
    return createSafeActionError('flagDisputeAction', milestoneError, 'Unable to flag dispute. Please try again.');
  }

  // 3. Mark deal status as 'disputed' (which pauses automated follow-ups!)
  await supabase
    .from('deals')
    .update({
      status: 'disputed',
      notes: reason ? `[DISPUTE LOGGED]: ${reason}` : undefined,
      updated_at: new Date().toISOString(),
    })
    .eq('id', dealId);

  revalidatePath('/deals');
  revalidatePath(`/deals/${dealId}`);
  revalidatePath('/dashboard');
  return { success: true };
}

export async function resolveDisputeAction(
  milestoneId: string,
  dealId: string
): Promise<PaymentActionResult> {
  await assertNotViewAsReadOnly();
  const mIdValid = uuidSchema.safeParse(milestoneId);
  const dIdValid = uuidSchema.safeParse(dealId);
  if (!mIdValid.success || !dIdValid.success) {
    return { error: 'Invalid Milestone or Deal ID format.' };
  }
  const cleanMilestoneId = mIdValid.data;
  const cleanDealId = dIdValid.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  // 1. Verify deal ownership
  const { data: deal } = await supabase
    .from('deals')
    .select('id, user_id')
    .eq('id', cleanDealId)
    .eq('user_id', user.id)
    .single();

  if (!deal) {
    return { error: 'Deal not found or unauthorized.' };
  }

  // 2. Fetch milestone verifying ownership
  const { data: milestone } = await supabase
    .from('milestones')
    .select('id, amount_paise, paid_amount_paise, due_date, status')
    .eq('id', cleanMilestoneId)
    .eq('deal_id', cleanDealId)
    .single();

  if (!milestone) {
    return { error: 'Milestone not found.' };
  }

  const today = getTodayDateString();
  const restoredMilestoneStatus = deriveMilestoneStatus(
    {
      amount_paise: milestone.amount_paise,
      paid_amount_paise: milestone.paid_amount_paise,
      due_date: milestone.due_date,
      is_disputed: false,
    },
    today
  );

  await supabase
    .from('milestones')
    .update({
      status: restoredMilestoneStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', cleanMilestoneId)
    .eq('deal_id', cleanDealId);

  // 3. Re-derive deal status
  const { data: allMilestones } = await supabase
    .from('milestones')
    .select('id, amount_paise, paid_amount_paise, due_date, status')
    .eq('deal_id', cleanDealId);

  if (allMilestones) {
    const newDealStatus = deriveDealStatus(
      {
        milestones: allMilestones.map((m) =>
          m.id === cleanMilestoneId ? { ...m, status: restoredMilestoneStatus } : m
        ),
      },
      'pending',
      today
    );

    await supabase
      .from('deals')
      .update({
        status: newDealStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', cleanDealId)
      .eq('user_id', user.id);
  }

  revalidatePath('/deals');
  revalidatePath(`/deals/${cleanDealId}`);
  revalidatePath('/dashboard');
  return { success: true };
}

export async function deletePaymentAction(
  paymentId: string,
  milestoneId: string,
  dealId: string
): Promise<PaymentActionResult> {
  await assertNotViewAsReadOnly();
  const pIdValid = uuidSchema.safeParse(paymentId);
  const mIdValid = uuidSchema.safeParse(milestoneId);
  const dIdValid = uuidSchema.safeParse(dealId);
  if (!pIdValid.success || !mIdValid.success || !dIdValid.success) {
    return { error: 'Invalid ID format provided.' };
  }
  const cleanPaymentId = pIdValid.data;
  const cleanMilestoneId = mIdValid.data;
  const cleanDealId = dIdValid.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  // 1. Delete payment record
  const { error: deleteError } = await supabase
    .from('payments')
    .delete()
    .eq('id', cleanPaymentId)
    .eq('user_id', user.id);

  if (deleteError) {
    return createSafeActionError('deletePaymentAction', deleteError, 'Unable to remove payment. Please try again.');
  }

  // 2. Recalculate remaining payments for this milestone
  const { data: remainingPayments } = await supabase
    .from('payments')
    .select('amount_paise')
    .eq('milestone_id', cleanMilestoneId)
    .eq('user_id', user.id);

  const newTotalPaidPaise = (remainingPayments || []).reduce(
    (sum, p) => sum + p.amount_paise,
    0
  );

  // 3. Fetch milestone to re-derive status
  const { data: milestone } = await supabase
    .from('milestones')
    .select('amount_paise, due_date, status')
    .eq('id', cleanMilestoneId)
    .single();

  if (milestone) {
    const today = getTodayDateString();
    const newMilestoneStatus = deriveMilestoneStatus(
      {
        amount_paise: milestone.amount_paise,
        paid_amount_paise: newTotalPaidPaise,
        due_date: milestone.due_date,
        is_disputed: milestone.status === 'disputed',
      },
      today
    );

    await supabase
      .from('milestones')
      .update({
        paid_amount_paise: newTotalPaidPaise,
        status: newMilestoneStatus,
        paid_at: newTotalPaidPaise >= milestone.amount_paise ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', cleanMilestoneId);

    // 4. Re-derive parent deal status
    const { data: allMilestones } = await supabase
      .from('milestones')
      .select('id, amount_paise, paid_amount_paise, due_date, status')
      .eq('deal_id', cleanDealId);

    if (allMilestones) {
      const newDealStatus = deriveDealStatus(
        {
          milestones: allMilestones.map((m) =>
            m.id === cleanMilestoneId
              ? { ...m, paid_amount_paise: newTotalPaidPaise, status: newMilestoneStatus }
              : m
          ),
        },
        'pending',
        today
      );

      await supabase
        .from('deals')
        .update({
          status: newDealStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', cleanDealId);
    }
  }

  revalidatePath('/deals');
  revalidatePath(`/deals/${cleanDealId}`);
  revalidatePath('/dashboard');
  return { success: true };
}
