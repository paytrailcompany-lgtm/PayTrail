import { z } from 'zod';

// Indian PAN regex: 5 uppercase letters, 4 digits, 1 uppercase letter
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

// Indian GSTIN regex: 2 digits state code, 10 chars PAN, 1 entity code, 1 'Z', 1 checksum
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

// UPI ID format: username@bank
export const UPI_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

// Indian IFSC code: 4 uppercase letters, 0, 6 alphanumeric chars
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export const onboardingSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name is too long'),
    handle: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, 'Handle must be at least 3 characters')
      .max(30, 'Handle must not exceed 30 characters')
      .regex(/^[a-z0-9_]+$/, 'Handle can only contain lowercase letters, numbers, and underscores'),
    businessName: z
      .string()
      .trim()
      .min(2, 'Business or creator name is required')
      .max(100, 'Business name is too long'),
    pan: z
      .string()
      .trim()
      .toUpperCase()
      .regex(PAN_REGEX, 'Enter a valid 10-character Indian PAN (e.g., ABCDE1234F)'),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || GSTIN_REGEX.test(val), {
        message: 'Enter a valid 15-character GSTIN (e.g., 29ABCDE1234F1Z5) or leave empty if not GST registered',
      }),
    address: z
      .string()
      .trim()
      .min(10, 'Complete billing address is required for invoices (at least 10 characters)')
      .max(300, 'Address is too long'),
    upiId: z
      .string()
      .trim()
      .toLowerCase()
      .regex(UPI_REGEX, 'Enter a valid UPI ID (e.g. name@okhdfcbank or 9876543210@upi)'),
    accountNumber: z
      .string()
      .trim()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || /^[0-9]{9,18}$/.test(val), {
        message: 'Bank account number must be between 9 and 18 digits',
      }),
    ifscCode: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || IFSC_REGEX.test(val), {
        message: 'Enter a valid 11-character IFSC code (e.g. HDFC0001234)',
      }),
    bankName: z.string().trim().max(100).optional().or(z.literal('')),
    beneficiaryName: z.string().trim().max(100).optional().or(z.literal('')),
  })
  .strict();

export type OnboardingInput = z.infer<typeof onboardingSchema>;

