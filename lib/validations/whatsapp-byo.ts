import { z } from 'zod';

export const saveConnectionSchema = z.object({
  phoneNumberId: z
    .string()
    .trim()
    .regex(/^\d{5,30}$/, 'Phone Number ID must consist of 5 to 30 numeric digits'),
  wabaId: z
    .string()
    .trim()
    .regex(/^\d{5,30}$/, 'WhatsApp Business Account (WABA) ID must consist of 5 to 30 numeric digits'),
  appId: z
    .string()
    .trim()
    .regex(/^\d{5,30}$/, 'App ID must consist of 5 to 30 numeric digits')
    .optional()
    .or(z.literal('')),
  appSecret: z
    .string()
    .trim()
    .min(16, 'Meta App Secret must be at least 16 characters')
    .max(128, 'Meta App Secret must not exceed 128 characters')
    .optional()
    .or(z.literal('')),
  accessToken: z
    .string()
    .trim()
    .min(30, 'System User Access Token must be at least 30 characters')
    .max(500, 'System User Access Token must not exceed 500 characters'),
  consentNoticeVersion: z.string().trim().default('2026.1').optional(),
  turnstileToken: z.string().trim().optional(),
});

export type SaveConnectionInput = z.infer<typeof saveConnectionSchema>;

export const checkTokenSchema = z.object({
  accessToken: z
    .string()
    .trim()
    .min(30, 'Access Token must be at least 30 characters')
    .max(500, 'Access Token must not exceed 500 characters'),
  appId: z
    .string()
    .trim()
    .regex(/^\d{5,30}$/, 'App ID must consist of 5 to 30 numeric digits'),
  appSecret: z
    .string()
    .trim()
    .min(16, 'App Secret must be at least 16 characters')
    .max(128, 'App Secret must not exceed 128 characters'),
});

export type CheckTokenInput = z.infer<typeof checkTokenSchema>;

export const testSendSchema = z.object({
  recipientPhone: z
    .string()
    .trim()
    .regex(/^\+?[1-9]\d{7,14}$/, 'Recipient phone must be a valid international phone number in E.164 format (e.g. +919876543210)'),
  templateName: z.string().trim().optional(),
});

export type TestSendInput = z.infer<typeof testSendSchema>;

export const replaceCredentialsSchema = z.object({
  accessToken: z
    .string()
    .trim()
    .min(30, 'Access Token must be at least 30 characters')
    .max(500, 'Access Token must not exceed 500 characters'),
  appSecret: z
    .string()
    .trim()
    .min(16, 'App Secret must be at least 16 characters')
    .max(128, 'App Secret must not exceed 128 characters')
    .optional()
    .or(z.literal('')),
});

export type ReplaceCredentialsInput = z.infer<typeof replaceCredentialsSchema>;
