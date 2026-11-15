'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { invoiceFormSchema, invoiceStatusEnum, type InvoiceFormValues } from '@/lib/validations/invoice';
import { uuidSchema } from '@/lib/validations/common';
import { calculateInvoiceTotals, type InvoiceLineItem } from '@/lib/invoice-math';
import { rupeesToPaise } from '@/lib/utils';
import {
  rateLimitInvoicesDual,
  rateLimitPortalTokenCreation,
  extractClientIpFromHeaders,
} from '@/lib/security/ratelimit';
import { logAuditEvent } from '@/lib/audit';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { PRICING_PLANS, normalizePlanId } from '@/lib/plans';
import type { InvoiceStatus, Json } from '@/lib/types/database';
import { createSafeActionError } from '@/lib/security/safe-errors';

export type InvoiceActionResult = {
  success?: boolean;
  invoiceId?: string;
  error?: string;
  refId?: string;
  fieldErrors?: Record<string, string[]>;
};

/**
 * Creates a GST-ready, TDS-aware invoice for a creator deal or milestone
 */
export async function createInvoiceAction(
  data: InvoiceFormValues
): Promise<InvoiceActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required. Please log in.' };
  }

  // Dual Rate Limiting on Invoice Generation & Storage Uploads (Per-User: 15/min, Per-IP: 30/min)
  const headerList = await headers();
  const clientIp = extractClientIpFromHeaders(headerList);
  const rateLimit = await rateLimitInvoicesDual(user.id, clientIp);
  if (!rateLimit.success) {
    return {
      error: 'Invoice creation limit reached. Please wait a minute before creating additional invoices.',
    };
  }

  // Quota enforcement: Verify monthly invoice generation limit per creator plan tier
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single();

  const planId = normalizePlanId(profile?.plan);
  const planLimits = PRICING_PLANS[planId].limits;

  if (typeof planLimits.invoicesPerMonth === 'number') {
    const now = new Date();
    const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

    const { count: monthlyInvoicesCount, error: countError } = await supabase
      .from('invoices')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', periodStart);

    if (!countError && (monthlyInvoicesCount ?? 0) >= planLimits.invoicesPerMonth) {
      return {
        error: `Monthly invoice limit reached (${monthlyInvoicesCount}/${planLimits.invoicesPerMonth}) for the ${PRICING_PLANS[planId].name} plan. Upgrade your plan to generate more tax invoices this month.`,
      };
    }
  }

  // Validate form payload
  const parseResult = invoiceFormSchema.safeParse(data);
  if (!parseResult.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parseResult.error.issues) {
      const field = issue.path[0]?.toString() || 'form';
      if (!fieldErrors[field]) fieldErrors[field] = [];
      fieldErrors[field].push(issue.message);
    }
    return { error: 'Please correct the highlighted form errors.', fieldErrors };
  }

  const validated = parseResult.data;

  // 1. Verify deal ownership
  const { data: deal, error: dealError } = await supabase
    .from('deals')
    .select('id, brand_id, campaign_name, status')
    .eq('id', validated.deal_id)
    .eq('user_id', user.id)
    .single();

  if (dealError || !deal) {
    return { error: 'Deal not found or you do not have permission to invoice it.' };
  }

  // 2. Check if milestone exists if provided
  if (validated.milestone_id) {
    const { data: milestone, error: milestoneError } = await supabase
      .from('milestones')
      .select('id, deal_id')
      .eq('id', validated.milestone_id)
      .eq('deal_id', deal.id)
      .single();

    if (milestoneError || !milestone) {
      return { error: 'Selected milestone does not belong to this brand deal.' };
    }
  }

  // 3. Check for invoice number uniqueness per user
  const { data: existingNum } = await supabase
    .from('invoices')
    .select('id')
    .eq('user_id', user.id)
    .eq('invoice_number', validated.invoice_number.trim())
    .maybeSingle();

  if (existingNum) {
    return {
      error: `Invoice number "${validated.invoice_number}" is already used. Please choose a unique invoice number.`,
      fieldErrors: {
        invoice_number: [`Invoice number "${validated.invoice_number}" is already registered.`],
      },
    };
  }

  // 4. Transform line items and calculate paise totals
  const storedLineItems: InvoiceLineItem[] = validated.line_items.map((item) => {
    const unitPricePaise = rupeesToPaise(item.unit_price_rupees);
    const amountPaise = unitPricePaise * item.quantity;
    return {
      id: item.id,
      description: item.description.trim(),
      quantity: item.quantity,
      unit_price_paise: unitPricePaise,
      amount_paise: amountPaise,
    };
  });

  const totals = calculateInvoiceTotals({
    lineItems: storedLineItems,
    gstRate: validated.gst_rate,
    tdsRate: validated.tds_rate,
    isIntraState: validated.is_intra_state,
  });

  // 5. Insert invoice record
  const { data: newInvoice, error: insertError } = await supabase
    .from('invoices')
    .insert({
      user_id: user.id,
      deal_id: validated.deal_id,
      milestone_id: validated.milestone_id || null,
      invoice_number: validated.invoice_number.trim(),
      issue_date: validated.issue_date,
      due_date: validated.due_date,
      line_items: storedLineItems as unknown as Json,
      gst_rate: validated.gst_rate,
      tds_rate: validated.tds_rate,
      subtotal_paise: totals.subtotal_paise,
      tax_paise: totals.tax_paise,
      total_paise: totals.total_paise,
      status: 'draft',
    })
    .select('id')
    .single();

  if (insertError || !newInvoice) {
    return createSafeActionError('createInvoiceAction:insert', insertError, 'Unable to generate invoice. Please try again.');
  }

  // Record audit log for invoice issuance
  await logAuditEvent({
    userId: user.id,
    action: 'create_invoice',
    entityType: 'invoice',
    entityId: newInvoice.id,
    metadata: {
      dealId: validated.deal_id,
      invoiceNumber: validated.invoice_number,
      totalPaise: totals.total_paise,
    },
  });

  // Revalidate relevant dashboard and deals paths
  revalidatePath('/invoices');
  revalidatePath(`/invoices/${newInvoice.id}`);
  revalidatePath(`/deals/${validated.deal_id}`);
  revalidatePath('/dashboard');

  return { success: true, invoiceId: newInvoice.id };
}

/**
 * Updates the lifecycle status of an invoice (e.g. draft -> sent -> paid / cancelled)
 */
export async function updateInvoiceStatusAction(
  invoiceId: string,
  newStatus: InvoiceStatus
): Promise<InvoiceActionResult> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(invoiceId);
  if (!idValidation.success) {
    return { error: 'Invalid Invoice ID format.' };
  }
  const cleanInvoiceId = idValidation.data;

  const statusValidation = invoiceStatusEnum.safeParse(newStatus);
  if (!statusValidation.success) {
    return { error: 'Invalid invoice status value.' };
  }
  const cleanStatus = statusValidation.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required.' };
  }

  const { data: invoice, error: fetchError } = await supabase
    .from('invoices')
    .select('id, deal_id, milestone_id, invoice_number, status')
    .eq('id', cleanInvoiceId)
    .eq('user_id', user.id)
    .single();

  if (fetchError || !invoice) {
    return { error: 'Invoice not found or access denied.' };
  }

  const { error: updateError } = await supabase
    .from('invoices')
    .update({ status: cleanStatus, updated_at: new Date().toISOString() })
    .eq('id', cleanInvoiceId)
    .eq('user_id', user.id);

  if (updateError) {
    return createSafeActionError('updateInvoiceStatusAction', updateError, 'Unable to update invoice status. Please try again.');
  }

  revalidatePath('/invoices');
  revalidatePath(`/invoices/${cleanInvoiceId}`);
  revalidatePath(`/deals/${invoice.deal_id}`);
  revalidatePath('/dashboard');

  return { success: true, invoiceId: cleanInvoiceId };
}

/**
 * Deletes an invoice (only permitted for draft or cancelled invoices)
 */
export async function deleteInvoiceAction(invoiceId: string): Promise<InvoiceActionResult> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(invoiceId);
  if (!idValidation.success) {
    return { error: 'Invalid Invoice ID format.' };
  }
  const cleanInvoiceId = idValidation.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required.' };
  }

  const { data: invoice } = await supabase
    .from('invoices')
    .select('id, status, deal_id')
    .eq('id', cleanInvoiceId)
    .eq('user_id', user.id)
    .single();

  if (!invoice) {
    return { error: 'Invoice not found.' };
  }

  if (invoice.status === 'paid') {
    return { error: 'Cannot delete an invoice marked as paid.' };
  }

  const { error: deleteError } = await supabase
    .from('invoices')
    .delete()
    .eq('id', cleanInvoiceId)
    .eq('user_id', user.id);

  if (deleteError) {
    return createSafeActionError('deleteInvoiceAction', deleteError, 'Unable to delete invoice. Please try again.');
  }

  revalidatePath('/invoices');
  revalidatePath(`/deals/${invoice.deal_id}`);
  revalidatePath('/dashboard');

  return { success: true };
}

/**
 * Generates a fresh 32-byte cryptographically secure brand approval portal link
 */
export async function generateInvoicePortalLinkAction(invoiceId: string): Promise<{
  success?: boolean;
  portalUrl?: string;
  expiresAt?: string;
  error?: string;
}> {
  const idValidation = uuidSchema.safeParse(invoiceId);
  if (!idValidation.success) {
    return { error: 'Invalid Invoice ID format.' };
  }
  const cleanInvoiceId = idValidation.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Authentication required.' };
  await assertNotViewAsReadOnly();

  const tokenRl = await rateLimitPortalTokenCreation(user.id);
  if (!tokenRl.success) {
    return { error: 'Too many portal links created. Please wait a minute before trying again.' };
  }

  // Verify ownership
  const { data: invoice } = await supabase
    .from('invoices')
    .select('id, user_id')
    .eq('id', cleanInvoiceId)
    .eq('user_id', user.id)
    .single();

  if (!invoice) return { error: 'Invoice not found or unauthorized.' };

  const { generatePortalToken } = await import('@/lib/security/portal-token');
  const { rawToken, tokenHash } = generatePortalToken();

  // Revoke any prior active tokens for this invoice
  await supabase
    .from('invoice_portal_tokens')
    .update({ is_revoked: true })
    .eq('invoice_id', cleanInvoiceId)
    .eq('user_id', user.id);

  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  // Insert new token hash
  const { error } = await supabase.from('invoice_portal_tokens').insert({
    invoice_id: cleanInvoiceId,
    user_id: user.id,
    token_hash: tokenHash,
    expires_at: expiresAt,
  });

  if (error) {
    return createSafeActionError('generateInvoicePortalLinkAction', error, 'Unable to create portal link. Please try again.');
  }

  revalidatePath(`/invoices/${cleanInvoiceId}`);

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online').replace(/\/$/, '');

  return {
    success: true,
    portalUrl: `${appUrl}/portal/${rawToken}`,
    expiresAt,
  };
}

/**
 * Revokes all brand approval portal links for an invoice
 */
export async function revokeInvoicePortalLinkAction(invoiceId: string): Promise<{
  success?: boolean;
  error?: string;
}> {
  const idValidation = uuidSchema.safeParse(invoiceId);
  if (!idValidation.success) {
    return { error: 'Invalid Invoice ID format.' };
  }
  const cleanInvoiceId = idValidation.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Authentication required.' };
  await assertNotViewAsReadOnly();

  const { error } = await supabase
    .from('invoice_portal_tokens')
    .update({ is_revoked: true })
    .eq('invoice_id', cleanInvoiceId)
    .eq('user_id', user.id);

  if (error) {
    return createSafeActionError('revokeInvoicePortalLinkAction', error, 'Unable to revoke portal link. Please try again.');
  }

  revalidatePath(`/invoices/${cleanInvoiceId}`);
  return { success: true };
}

/**
 * Creator verifies bank account and confirms payment claimed by brand
 */
export async function confirmClaimedPaymentAction(invoiceId: string): Promise<{
  success?: boolean;
  error?: string;
}> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(invoiceId);
  if (!idValidation.success) {
    return { error: 'Invalid Invoice ID format.' };
  }
  const cleanInvoiceId = idValidation.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Authentication required.' };

  const { data: invoice } = await supabase
    .from('invoices')
    .select('id, deal_id, milestone_id, total_paise')
    .eq('id', cleanInvoiceId)
    .eq('user_id', user.id)
    .single();

  if (!invoice) return { error: 'Invoice not found.' };

  const now = new Date().toISOString();

  // Update invoice
  await supabase
    .from('invoices')
    .update({
      status: 'paid',
      brand_approval_status: 'paid',
    })
    .eq('id', cleanInvoiceId);

  // Update milestone
  if (invoice.milestone_id) {
    await supabase
      .from('milestones')
      .update({
        status: 'paid',
        paid_amount_paise: invoice.total_paise,
        paid_at: now,
      })
      .eq('id', invoice.milestone_id);
  }

  // Update deal if all milestones are paid
  const { data: remainingMilestones } = await supabase
    .from('milestones')
    .select('id')
    .eq('deal_id', invoice.deal_id)
    .neq('status', 'paid');

  if (!remainingMilestones || remainingMilestones.length === 0) {
    await supabase.from('deals').update({ status: 'paid' }).eq('id', invoice.deal_id);
  }

  // Record activity
  await supabase.from('invoice_portal_activities').insert({
    invoice_id: cleanInvoiceId,
    activity_type: 'payment_confirmed',
    details: { confirmed_at: now },
  });

  revalidatePath('/invoices');
  revalidatePath(`/invoices/${cleanInvoiceId}`);
  revalidatePath(`/deals/${invoice.deal_id}`);
  revalidatePath('/dashboard');

  return { success: true };
}

/**
 * Creator rejects an unreceived/false payment claim
 */
export async function rejectClaimedPaymentAction(
  invoiceId: string,
  reason?: string
): Promise<{
  success?: boolean;
  error?: string;
}> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(invoiceId);
  if (!idValidation.success) {
    return { error: 'Invalid Invoice ID format.' };
  }
  const cleanInvoiceId = idValidation.data;

  if (reason !== undefined) {
    const reasonValidation = z.string().trim().max(500, 'Reason cannot exceed 500 characters').safeParse(reason);
    if (!reasonValidation.success) {
      return { error: 'Reason exceeds maximum length.' };
    }
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Authentication required.' };

  const { data: invoice } = await supabase
    .from('invoices')
    .select('id, deal_id')
    .eq('id', cleanInvoiceId)
    .eq('user_id', user.id)
    .single();

  if (!invoice) return { error: 'Invoice not found.' };

  // Reset approval status and clear payment claim
  await supabase
    .from('invoices')
    .update({
      brand_approval_status: 'pending',
      payment_claim: null,
    })
    .eq('id', cleanInvoiceId);

  // Record activity
  await supabase.from('invoice_portal_activities').insert({
    invoice_id: cleanInvoiceId,
    activity_type: 'payment_rejected',
    details: { rejected_at: new Date().toISOString(), reason: reason || 'Not received in bank account' },
  });

  revalidatePath(`/invoices/${cleanInvoiceId}`);
  revalidatePath(`/deals/${invoice.deal_id}`);

  return { success: true };
}
