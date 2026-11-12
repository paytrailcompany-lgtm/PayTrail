import { z } from 'zod';
import type { PaymentMethod } from '../types/database';

export const PAYMENT_METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'upi', label: 'UPI (GPay / PhonePe / Paytm)' },
  { value: 'bank_transfer', label: 'Direct Bank Transfer / Account Transfer' },
  { value: 'neft', label: 'NEFT' },
  { value: 'rtgs', label: 'RTGS' },
  { value: 'imps', label: 'IMPS' },
  { value: 'cheque', label: 'Cheque / DD' },
  { value: 'other', label: 'Other Settlement' },
];

export const recordPaymentSchema = z
  .object({
    milestoneId: z.string().uuid('Invalid Milestone ID'),
    dealId: z.string().uuid('Invalid Deal ID'),
    amountRupees: z
      .coerce
      .number({ message: 'Payment amount must be a number' })
      .positive('Payment amount must be greater than ₹0')
      .max(100_000_000, 'Payment amount cannot exceed ₹10 Crores')
      .refine((v) => Number.isFinite(v), { message: 'Invalid payment amount' }),
    paidOn: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Payment date must be in YYYY-MM-DD format')
      .default(() => new Date().toISOString().split('T')[0]),
    method: z
      .enum(['upi', 'bank_transfer', 'neft', 'rtgs', 'imps', 'cheque', 'other'] as const, {
        message: 'Please select a valid payment method',
      })
      .default('bank_transfer'),
    reference: z
      .string()
      .trim()
      .max(100, 'Reference cannot exceed 100 characters')
      .optional()
      .or(z.literal('')),
    notes: z
      .string()
      .trim()
      .max(500, 'Notes cannot exceed 500 characters')
      .optional()
      .or(z.literal('')),
  })
  .strict();

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

export const disputeSchema = z
  .object({
    milestoneId: z.string().uuid('Invalid Milestone ID'),
    dealId: z.string().uuid('Invalid Deal ID'),
    reason: z
      .string()
      .trim()
      .min(5, 'Dispute reason must be at least 5 characters')
      .max(500, 'Reason cannot exceed 500 characters'),
  })
  .strict();

export type DisputeInput = z.infer<typeof disputeSchema>;

