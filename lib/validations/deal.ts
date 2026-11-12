import { z } from 'zod';
import { rupeesToPaise } from '../utils';
import type { DealStatus } from '../types/database';

export const PAYMENT_TERMS_OPTIONS = [
  { value: 0, label: 'Immediate / 100% Advance', description: 'Due upon contract signing' },
  { value: 15, label: 'Net 15 Days', description: 'Due 15 days after deliverables / invoice' },
  { value: 30, label: 'Net 30 Days (Standard)', description: 'Due 30 days after invoice' },
  { value: 45, label: 'Net 45 Days', description: 'Due 45 days after invoice' },
  { value: 60, label: 'Net 60 Days', description: 'Due 60 days after invoice' },
  { value: 90, label: 'Net 90 Days', description: 'Due 90 days after invoice' },
] as const;

export const DEAL_STATUSES: readonly DealStatus[] = [
  'draft',
  'sent',
  'pending',
  'partially_paid',
  'overdue',
  'paid',
  'disputed',
] as const;

export const dealSchema = z
  .object({
    brandId: z.string().uuid('Please select a valid sponsor brand'),
    campaignName: z
      .string()
      .trim()
      .min(2, 'Campaign name must be at least 2 characters')
      .max(150, 'Campaign name cannot exceed 150 characters'),
    deliverables: z
      .string()
      .trim()
      .min(5, 'Deliverables description must be at least 5 characters (e.g. 1 YT Dedicated Video + 2 IG Reels)')
      .max(1000, 'Deliverables description is too long'),
    amountRupees: z
      .coerce
      .number({ message: 'Deal amount must be a number' })
      .positive('Deal amount must be greater than ₹0')
      .max(100_000_000, 'Deal amount cannot exceed ₹10 Crores')
      .refine((val) => Number.isFinite(val), { message: 'Enter a valid amount' }),
    paymentTermsDays: z
      .coerce
      .number({ message: 'Payment terms must be a number' })
      .int('Payment terms must be integer days')
      .min(0, 'Payment terms cannot be negative')
      .max(365, 'Payment terms cannot exceed 365 days')
      .default(30),
    dealDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Deal date must be in YYYY-MM-DD format')
      .default(() => new Date().toISOString().split('T')[0]),
    status: z
      .enum(['draft', 'sent', 'pending', 'partially_paid', 'overdue', 'paid', 'disputed'] as const, {
        message: 'Select a valid deal status',
      })
      .default('draft'),
    notes: z
      .string()
      .trim()
      .max(2000, 'Notes cannot exceed 2000 characters')
      .optional()
      .or(z.literal('')),
  })
  .strict();

export type DealInput = z.infer<typeof dealSchema>;

/**
 * Transforms validated DealInput into database payload with exact integer paise
 */
export function transformDealInputToDb(input: DealInput, userId: string) {
  return {
    user_id: userId,
    brand_id: input.brandId,
    campaign_name: input.campaignName,
    deliverables: input.deliverables,
    total_amount_paise: rupeesToPaise(input.amountRupees),
    currency: 'INR',
    payment_terms_days: input.paymentTermsDays,
    deal_date: input.dealDate,
    status: input.status,
    notes: input.notes ? input.notes : null,
  };
}
