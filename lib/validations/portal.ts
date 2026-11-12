import { z } from 'zod';

export const brandApproveSchema = z
  .object({
    expectedPaymentDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected payment date must be in YYYY-MM-DD format')
      .optional()
      .nullable(),
    notes: z.string().trim().max(500, 'Notes must be under 500 characters').optional().nullable(),
    turnstileToken: z.string().max(4096).optional(),
  })
  .strict();

export type BrandApproveInput = z.infer<typeof brandApproveSchema>;

export const brandRequestChangesSchema = z
  .object({
    contactName: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must be under 100 characters'),
    contactEmail: z.string().trim().email('Please enter a valid work email address'),
    reason: z
      .string()
      .trim()
      .min(5, 'Please provide details on what needs to be changed (min 5 characters)')
      .max(1000, 'Reason must be under 1000 characters'),
    turnstileToken: z.string().max(4096).optional(),
  })
  .strict();

export type BrandRequestChangesInput = z.infer<typeof brandRequestChangesSchema>;

export const brandRaiseDisputeSchema = z
  .object({
    contactName: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must be under 100 characters'),
    contactEmail: z.string().trim().email('Please enter a valid work email address'),
    reason: z
      .string()
      .trim()
      .min(5, 'Please provide a reason for the dispute (min 5 characters)')
      .max(1000, 'Reason must be under 1000 characters'),
    turnstileToken: z.string().max(4096).optional(),
  })
  .strict();

export type BrandRaiseDisputeInput = z.infer<typeof brandRaiseDisputeSchema>;

export const brandClaimPaymentSchema = z
  .object({
    utr: z
      .string()
      .trim()
      .min(6, 'Transaction reference/UTR must be at least 6 characters')
      .max(50, 'Transaction reference must be under 50 characters')
      .regex(/^[A-Za-z0-9\-_]+$/, 'UTR must contain letters, numbers, hyphens, or underscores only'),
    paidDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Payment date must be in YYYY-MM-DD format'),
    paymentMethod: z
      .enum(['upi', 'bank_transfer', 'neft', 'rtgs', 'imps', 'other'])
      .default('neft'),
    contactEmail: z.string().trim().email('Please enter your contact email address'),
    turnstileToken: z.string().max(4096).optional(),
  })
  .strict();

export type BrandClaimPaymentInput = z.infer<typeof brandClaimPaymentSchema>;
