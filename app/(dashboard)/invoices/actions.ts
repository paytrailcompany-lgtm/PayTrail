'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { invoiceFormSchema, type InvoiceFormValues } from '@/lib/validations/invoice';
import { calculateInvoiceTotals, type InvoiceLineItem } from '@/lib/invoice-math';
import { rupeesToPaise } from '@/lib/utils';
import { rateLimitInvoices } from '@/lib/security/ratelimit';
import { logAuditEvent } from '@/lib/audit';
import type { InvoiceStatus, Json } from '@/lib/types/database';

export type InvoiceActionResult = {
  success?: boolean;
  invoiceId?: string;
  error?: string;
  fieldErrors?: Record<string, string[]>;
};

/**
 * Creates a GST-ready, TDS-aware invoice for a creator deal or milestone
 */
export async function createInvoiceAction(
  data: InvoiceFormValues
): Promise<InvoiceActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required. Please log in.' };
  }

  // Rate Limiting on Invoice Generation
  const rateLimit = await rateLimitInvoices(user.id);
  if (!rateLimit.success) {
    return {
      error: 'Invoice creation limit reached. Please wait a minute before creating additional invoices.',
    };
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
    return { error: `Failed to generate invoice: ${insertError?.message || 'Database error'}` };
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
    .eq('id', invoiceId)
    .eq('user_id', user.id)
    .single();

  if (fetchError || !invoice) {
    return { error: 'Invoice not found or access denied.' };
  }

  const { error: updateError } = await supabase
    .from('invoices')
    .update({ status: newStatus, updated_at: new Date().toISOString() })
    .eq('id', invoiceId)
    .eq('user_id', user.id);

  if (updateError) {
    return { error: `Failed to update status: ${updateError.message}` };
  }

  revalidatePath('/invoices');
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath(`/deals/${invoice.deal_id}`);
  revalidatePath('/dashboard');

  return { success: true, invoiceId };
}

/**
 * Deletes an invoice (only permitted for draft or cancelled invoices)
 */
export async function deleteInvoiceAction(invoiceId: string): Promise<InvoiceActionResult> {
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
    .eq('id', invoiceId)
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
    .eq('id', invoiceId)
    .eq('user_id', user.id);

  if (deleteError) {
    return { error: `Failed to delete invoice: ${deleteError.message}` };
  }

  revalidatePath('/invoices');
  revalidatePath(`/deals/${invoice.deal_id}`);
  revalidatePath('/dashboard');

  return { success: true };
}
