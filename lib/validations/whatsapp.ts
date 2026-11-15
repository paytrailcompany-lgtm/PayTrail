import { z } from 'zod';

/**
 * Standard E.164 phone number validation regex (e.g. +919876543210)
 */
export const E164_PHONE_REGEX = /^\+[1-9]\d{6,14}$/;

export const phoneVerificationRequestSchema = z
  .object({
    phone: z
      .string()
      .trim()
      .regex(
        E164_PHONE_REGEX,
        'Please enter a valid phone number in international format with country code (e.g. +91 98765 43210)'
      ),
  })
  .strict();

export type PhoneVerificationRequestInput = z.infer<typeof phoneVerificationRequestSchema>;

export const phoneVerificationConfirmSchema = z
  .object({
    phone: z
      .string()
      .trim()
      .regex(E164_PHONE_REGEX, 'Invalid phone number format'),
    code: z
      .string()
      .trim()
      .length(6, 'Verification code must be exactly 6 digits')
      .regex(/^\d{6}$/, 'Verification code must contain digits only'),
    consent: z
      .boolean()
      .refine((val) => val === true, {
        message: 'You must provide consent to receive WhatsApp notifications and log deals.',
      }),
  })
  .strict();

export type PhoneVerificationConfirmInput = z.infer<typeof phoneVerificationConfirmSchema>;

export const startVerificationSchema = z
  .object({
    phone: z
      .string()
      .trim()
      .regex(
        E164_PHONE_REGEX,
        'Please enter a valid phone number in international format with country code (e.g. +91 98765 43210)'
      ),
    turnstileToken: z.string().trim().max(4096).optional(),
  })
  .strict();

export type StartVerificationInput = z.infer<typeof startVerificationSchema>;

export const extractedDealDataSchema = z
  .object({
    brandName: z.string().trim().nullable(),
    amountRupees: z.number().positive().max(100_000_000).nullable(),
    deliverables: z.string().trim().nullable(),
    paymentTermsDays: z.number().int().min(0).max(365).nullable(),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    confidence: z.enum(['high', 'medium', 'low']).default('medium'),
    notes: z.string().trim().nullable().optional(),
  })
  .strict();

export type ExtractedDealData = z.infer<typeof extractedDealDataSchema>;
