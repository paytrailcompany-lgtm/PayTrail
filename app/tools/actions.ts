'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { checkRateLimit } from '@/lib/security/ratelimit';
import { createSafeActionError } from '@/lib/security/safe-errors';
import { PRICING_PLANS, normalizePlanId } from '@/lib/plans';
import { calculateInvoiceTotals, roundHalfUpPaise } from '@/lib/invoice-math';
import { rupeesToPaise } from '@/lib/utils';

const freeInvoiceSaveSchema = z
  .object({
    invoiceNumber: z
      .string()
      .trim()
      .min(1, 'Invoice number is required')
      .max(50, 'Invoice number cannot exceed 50 characters'),
    dealDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Issue date must be in YYYY-MM-DD format'),
    dueDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be in YYYY-MM-DD format'),
    clientName: z
      .string()
      .trim()
      .min(2, 'Client / Brand name must be at least 2 characters')
      .max(120, 'Client name cannot exceed 120 characters'),
    clientEmail: z
      .string()
      .trim()
      .email('Please enter a valid email address')
      .optional()
      .or(z.literal('')),
    clientAddress: z
      .string()
      .trim()
      .max(500, 'Address is too long')
      .optional()
      .or(z.literal('')),
    clientGstin: z
      .string()
      .trim()
      .max(20, 'GSTIN cannot exceed 20 characters')
      .optional()
      .or(z.literal('')),
    lineItems: z
      .array(
        z
          .object({
            id: z.string().max(64).optional(),
            description: z
              .string()
              .trim()
              .min(1, 'Item description is required')
              .max(250, 'Item description is too long'),
            quantity: z
              .number()
              .int('Quantity must be an integer')
              .positive('Quantity must be at least 1')
              .max(10000, 'Quantity too large'),
            rateINR: z
              .number()
              .nonnegative('Rate cannot be negative')
              .max(100_000_000, 'Rate too large')
              .refine((v) => Number.isFinite(v), { message: 'Invalid rate' }),
            amountINR: z
              .number()
              .nonnegative('Amount cannot be negative')
              .max(100_000_000, 'Amount too large')
              .refine((v) => Number.isFinite(v), { message: 'Invalid amount' }),
          })
          .strict()
      )
      .min(1, 'At least one line item is required')
      .max(50, 'Maximum 50 line items allowed'),
    gstRate: z
      .number()
      .nonnegative()
      .max(100, 'Invalid GST rate')
      .refine((v) => Number.isFinite(v), { message: 'Invalid GST rate' })
      .default(0),
    tdsRate: z
      .number()
      .nonnegative()
      .max(100, 'Invalid TDS rate')
      .refine((v) => Number.isFinite(v), { message: 'Invalid TDS rate' })
      .default(0),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes cannot exceed 1000 characters')
      .optional()
      .or(z.literal('')),
  })
  .strict();

export type FreeInvoiceSaveInput = z.infer<typeof freeInvoiceSaveSchema>;

export interface SaveToolInvoiceResult {
  success?: boolean;
  dealId?: string;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

/**
 * Saves a tool-generated invoice into the logged-in creator's PayTrail dashboard
 * as a registered Brand, Deal, Milestone, and Invoice record.
 */
export async function saveToolInvoiceAsDealAction(
  input: FreeInvoiceSaveInput
): Promise<SaveToolInvoiceResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: 'You must be signed in to save an invoice to your PayTrail dashboard.',
    };
  }

  // 1. IP Rate Limiting
  const headerList = await headers();
  const ip =
    headerList.get('x-forwarded-for')?.split(',')[0].trim() ||
    headerList.get('x-real-ip') ||
    '127.0.0.1';

  const rateCheck = await checkRateLimit(`tool_save_deal_${user.id}_${ip}`, 10, 60);
  if (!rateCheck.success) {
    return {
      error: 'Too many requests. Please wait a minute before saving another invoice.',
    };
  }

  // 2. Validate Input
  const validation = freeInvoiceSaveSchema.safeParse(input);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please correct the invalid fields in your invoice before saving.',
    };
  }

  const data = validation.data;

  // 3. Quota check against user's plan
  const configuredOwnerId = process.env.OWNER_USER_ID?.trim();
  const isOwner = Boolean(configuredOwnerId && user.id === configuredOwnerId);

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single();

  const planId = isOwner ? 'pro' : normalizePlanId(profile?.plan);
  const planConfig = PRICING_PLANS[planId];

  if (!isOwner && planConfig.limits.activeDeals !== 'unlimited') {
    const { count } = await supabase
      .from('deals')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .neq('status', 'paid')
      .neq('status', 'disputed');

    if (count !== null && count >= planConfig.limits.activeDeals) {
      return {
        error: `You have reached the limit of ${planConfig.limits.activeDeals} active deals on the ${planConfig.name} plan. Upgrade to Pro for unlimited deals.`,
      };
    }
  }

  // 4. Financial Calculations in Paise via centralized module
  const totals = calculateInvoiceTotals({
    lineItems: data.lineItems.map((item, idx) => ({
      id: `item-${idx}`,
      description: item.description,
      quantity: item.quantity || 1,
      unit_price_paise: roundHalfUpPaise((item.rateINR || 0) * 100),
      amount_paise: rupeesToPaise(item.amountINR || 0),
    })),
    gstRate: data.gstRate,
    tdsRate: data.tdsRate || 0,
  });
  const subtotalPaise = totals.subtotal_paise;
  const taxPaise = totals.tax_paise;
  const totalPaise = totals.total_paise;

  // 5. Find or Create Brand for this Client
  let brandId: string;
  const { data: existingBrand } = await supabase
    .from('brands')
    .select('id')
    .eq('created_by', user.id)
    .ilike('name', data.clientName.trim())
    .limit(1)
    .maybeSingle();

  if (existingBrand) {
    brandId = existingBrand.id;
  } else {
    const { data: newBrand, error: brandCreateError } = await supabase
      .from('brands')
      .insert({
        name: data.clientName.trim(),
        category: 'Brand Sponsor',
        created_by: user.id,
      })
      .select('id')
      .single();

    if (brandCreateError || !newBrand) {
      return {
        error: `Could not create brand profile: ${brandCreateError?.message || 'Database error'}`,
      };
    }
    brandId = newBrand.id;
  }

  // If client email provided, ensure contact exists
  if (data.clientEmail && data.clientEmail.trim()) {
    const { data: existingContact } = await supabase
      .from('contacts')
      .select('id')
      .eq('brand_id', brandId)
      .ilike('email', data.clientEmail.trim())
      .limit(1)
      .maybeSingle();

    if (!existingContact) {
      await supabase.from('contacts').insert({
        user_id: user.id,
        brand_id: brandId,
        name: data.clientName.trim(),
        role: 'finance',
        email: data.clientEmail.trim(),
      });
    }
  }

  // 6. Calculate payment terms in days
  const dealDateObj = new Date(data.dealDate);
  const dueDateObj = new Date(data.dueDate);
  const termsDays = Math.max(
    0,
    Math.round((dueDateObj.getTime() - dealDateObj.getTime()) / (1000 * 60 * 60 * 24))
  );

  const deliverablesSummary = data.lineItems
    .map((item) => `${item.description} (x${item.quantity})`)
    .join(', ');

  // 7. Insert Deal
  const { data: deal, error: dealError } = await supabase
    .from('deals')
    .insert({
      user_id: user.id,
      brand_id: brandId,
      campaign_name: `${data.clientName.trim()} - Invoice #${data.invoiceNumber}`,
      deliverables: deliverablesSummary || 'Campaign Deliverables',
      total_amount_paise: totalPaise,
      currency: 'INR',
      payment_terms_days: termsDays || 30,
      status: 'sent',
      notes: data.notes || null,
      deal_date: data.dealDate,
    })
    .select('id')
    .single();

  if (dealError || !deal) {
    return {
      error: `Failed to create deal record: ${dealError?.message || 'Unknown error'}`,
    };
  }

  // 8. Insert Milestone
  const { data: milestone, error: milestoneError } = await supabase
    .from('milestones')
    .insert({
      deal_id: deal.id,
      label: 'on_completion',
      custom_label: `Invoice #${data.invoiceNumber}`,
      amount_paise: totalPaise,
      due_date: data.dueDate,
      status: 'pending',
      paid_amount_paise: 0,
    })
    .select('id')
    .single();

  if (milestoneError || !milestone) {
    return {
      error: `Failed to create milestone: ${milestoneError?.message || 'Unknown error'}`,
    };
  }

  // 9. Insert Invoice
  const { error: invoiceError } = await supabase
    .from('invoices')
    .insert({
      deal_id: deal.id,
      milestone_id: milestone.id,
      user_id: user.id,
      invoice_number: data.invoiceNumber,
      issue_date: data.dealDate,
      due_date: data.dueDate,
      line_items: data.lineItems,
      gst_rate: data.gstRate,
      tds_rate: data.tdsRate,
      subtotal_paise: subtotalPaise,
      tax_paise: taxPaise,
      total_paise: totalPaise,
      status: 'sent',
    });

  if (invoiceError) {
    return createSafeActionError(
      'saveInvoiceFromToolAction',
      invoiceError,
      'Failed to save invoice record. Please try again.'
    );
  }

  revalidatePath('/deals');
  revalidatePath('/invoices');
  revalidatePath('/dashboard');

  return {
    success: true,
    dealId: deal.id,
  };
}
