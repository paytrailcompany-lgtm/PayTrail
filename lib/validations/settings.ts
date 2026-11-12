import { z } from 'zod';
import { PAN_REGEX, GSTIN_REGEX, UPI_REGEX, IFSC_REGEX } from './profile';

export const profileSettingsSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, { message: 'Full name must be at least 2 characters' })
      .max(100, { message: 'Full name cannot exceed 100 characters' }),
    handle: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, { message: 'Creator handle must be at least 3 characters' })
      .max(30, { message: 'Creator handle cannot exceed 30 characters' })
      .regex(/^[a-z0-9_]+$/, {
        message: 'Handle can only contain lowercase letters, numbers, and underscores',
      }),
    businessName: z
      .string()
      .trim()
      .min(2, { message: 'Business or creator brand name is required' })
      .max(100, { message: 'Business name cannot exceed 100 characters' }),
    address: z
      .string()
      .trim()
      .min(10, { message: 'Registered billing address is required for invoices (at least 10 characters)' })
      .max(300, { message: 'Billing address cannot exceed 300 characters' }),
    timezone: z
      .string()
      .trim()
      .min(1, { message: 'Timezone is required' })
      .max(64)
      .default('Asia/Kolkata'),
  })
  .strict();

export type ProfileSettingsFormValues = z.infer<typeof profileSettingsSchema>;

export const MASKED_PAN_REGEX = /^[A-Z]{5}\*{4}[A-Z]$/;
export const MASKED_ACCOUNT_REGEX = /^[•*]{4,14}[0-9]{4}$/;

export const taxAndBankSettingsSchema = z
  .object({
    pan: z
      .string()
      .trim()
      .toUpperCase()
      .refine((val) => PAN_REGEX.test(val) || MASKED_PAN_REGEX.test(val), {
        message: 'Enter a valid 10-character Indian PAN (e.g., ABCDE1234F)',
      }),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || GSTIN_REGEX.test(val), {
        message: 'Enter a valid 15-character GSTIN (e.g., 29ABCDE1234F1Z5) or leave empty if exempt',
      }),
    upiId: z
      .string()
      .trim()
      .toLowerCase()
      .regex(UPI_REGEX, { message: 'Enter a valid UPI ID (e.g. name@okhdfcbank or 9876543210@upi)' }),
    accountNumber: z
      .string()
      .trim()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || /^[0-9]{9,18}$/.test(val) || MASKED_ACCOUNT_REGEX.test(val), {
        message: 'Account number should be 9 to 18 digits',
      }),
    ifsc: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || IFSC_REGEX.test(val), {
        message: 'Enter a valid 11-character IFSC code (e.g., HDFC0001234)',
      }),
    bankName: z.string().trim().max(100).optional().or(z.literal('')),
    beneficiaryName: z.string().trim().max(100).optional().or(z.literal('')),
  })
  .strict();

export type TaxAndBankSettingsFormValues = z.infer<typeof taxAndBankSettingsSchema>;

export const reminderStepConfigSchema = z
  .object({
    offset_days: z.number().int().min(-30).max(60),
    channel: z.enum(['email', 'whatsapp', 'email_whatsapp']),
    template_id: z.string().min(1).max(64),
    enabled: z.boolean().default(true),
  })
  .strict();

export const reminderRulesSettingsSchema = z
  .object({
    name: z.string().trim().min(1).max(100).default('Default Creator Schedule'),
    steps: z.array(reminderStepConfigSchema).min(1, { message: 'At least one reminder step must be enabled' }).max(20),
  })
  .strict();

export type ReminderRulesSettingsFormValues = z.infer<typeof reminderRulesSettingsSchema>;
export type ReminderStepConfig = z.infer<typeof reminderStepConfigSchema>;

export const themePreferenceSchema = z.enum(['system', 'light', 'dark']);
export type ThemePreferenceValue = z.infer<typeof themePreferenceSchema>;

