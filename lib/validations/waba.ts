import { z } from 'zod';

/**
 * Normalizes an international or Indian mobile phone number to E.164 format.
 * Examples:
 *   "9876543210" -> "+919876543210"
 *   "09876543210" -> "+919876543210"
 *   "919876543210" -> "+919876543210"
 *   "+91 98765-43210" -> "+919876543210"
 *   "+1 (555) 123-4567" -> "+15551234567"
 */
export function normalizePhoneNumber(raw: string): string {
  if (!raw) return '';
  const cleaned = raw.trim().replace(/[\s\-\(\)]/g, '');

  if (cleaned.startsWith('+')) {
    const digits = cleaned.slice(1).replace(/\D/g, '');
    return `+${digits}`;
  }

  // 10-digit Indian standard mobile
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }

  // 11-digit starting with 0 (Indian trunk code)
  if (/^0[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned.slice(1)}`;
  }

  // 12-digit starting with 91
  if (/^91[6-9]\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  // Fallback: prepend + if only digits
  if (/^\d{8,15}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  return cleaned;
}

export const phoneRegex = /^\+[1-9]\d{7,14}$/;

export const wabaConnectSchema = z
  .object({
    wabaId: z
      .string()
      .trim()
      .min(5, 'WABA ID must be at least 5 digits')
      .max(30, 'WABA ID is too long')
      .regex(/^\d+$/, 'WABA ID must contain only digits'),
    phoneNumberId: z
      .string()
      .trim()
      .min(5, 'Phone Number ID must be at least 5 digits')
      .max(30, 'Phone Number ID is too long')
      .regex(/^\d+$/, 'Phone Number ID must contain only digits'),
    phoneNumber: z
      .string()
      .trim()
      .transform(normalizePhoneNumber)
      .refine((val) => phoneRegex.test(val), {
        message: 'Invalid phone number. Provide a valid mobile number with country code (e.g. +919876543210)',
      }),
    businessName: z
      .string()
      .trim()
      .min(2, 'Business name must be at least 2 characters')
      .max(120, 'Business name cannot exceed 120 characters'),
    accessToken: z
      .string()
      .trim()
      .min(15, 'Access token is required and must be at least 15 characters')
      .max(1024, 'Access token is unexpectedly long'),
  })
  .strict();

export type WabaConnectInput = z.infer<typeof wabaConnectSchema>;

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const wabaSettingsSchema = z
  .object({
    autoSend: z.boolean().default(true),
    fallbackToEmail: z.boolean().default(true),
    quietHoursStart: z
      .string()
      .trim()
      .regex(timeRegex, 'Start time must be in 24h format (HH:mm, e.g. 20:00)')
      .default('20:00'),
    quietHoursEnd: z
      .string()
      .trim()
      .regex(timeRegex, 'End time must be in 24h format (HH:mm, e.g. 09:00)')
      .default('09:00'),
  })
  .strict();

export type WabaSettingsInput = z.infer<typeof wabaSettingsSchema>;

export const testMessageSchema = z
  .object({
    recipientPhone: z
      .string()
      .trim()
      .transform(normalizePhoneNumber)
      .refine((val) => phoneRegex.test(val), {
        message: 'Invalid recipient phone. Include country code (e.g. +919876543210)',
      }),
    templateName: z.string().trim().max(64).optional().default('upcoming_payment'),
  })
  .strict();

export type TestMessageInput = z.infer<typeof testMessageSchema>;

export const milestoneChannelToggleSchema = z
  .object({
    milestoneId: z.string().uuid('Invalid milestone ID'),
    whatsappEnabled: z.boolean(),
    reminderChannel: z.enum(['email', 'whatsapp', 'email_whatsapp']),
  })
  .strict();

export type MilestoneChannelToggleInput = z.infer<typeof milestoneChannelToggleSchema>;

export const manualFollowUpSchema = z
  .object({
    milestoneId: z.string().uuid('Invalid milestone ID'),
    channel: z.enum(['email', 'whatsapp', 'both']),
    customNote: z.string().trim().max(500, 'Custom note cannot exceed 500 characters').optional(),
  })
  .strict();

export type ManualFollowUpInput = z.infer<typeof manualFollowUpSchema>;
