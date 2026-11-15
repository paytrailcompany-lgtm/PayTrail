import { z } from 'zod';

/**
 * Common primitive and security-hardened validation schemas
 * Enforces strict typing, length limits, formats, and rejects unexpected extra fields (.strict())
 */

export const uuidSchema = z
  .string()
  .trim()
  .uuid({ message: 'Invalid identifier format (UUID required)' });

export const portalTokenSchema = z
  .string()
  .trim()
  .regex(/^[a-f0-9]{64}$/, {
    message: 'Invalid portal token format (must be 64-character hexadecimal)',
  });

export const creatorHandleSchema = z
  .string()
  .trim()
  .min(3, { message: 'Creator handle must be at least 3 characters' })
  .max(30, { message: 'Creator handle cannot exceed 30 characters' })
  .regex(/^[a-z0-9][a-z0-9_-]*[a-z0-9]$/, {
    message: 'Handle can only contain lowercase letters, numbers, hyphens, and underscores',
  });

export const guideSlugSchema = z
  .string()
  .trim()
  .min(2, { message: 'Guide slug must be at least 2 characters' })
  .max(64, { message: 'Guide slug cannot exceed 64 characters' })
  .regex(/^[a-z0-9-]+$/, {
    message: 'Slug must contain lowercase alphanumeric characters and hyphens only',
  });

export const razorpaySubscriptionIdSchema = z
  .string()
  .trim()
  .regex(/^sub_[A-Za-z0-9]{6,40}$/, {
    message: 'Invalid Razorpay subscription ID format',
  });

export const mfaCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, { message: 'Verification code must be exactly 6 digits' });

export const authCallbackQuerySchema = z
  .object({
    code: z.string().trim().min(1).max(512).optional(),
    next: z.string().trim().max(1024).optional(),
    error: z.string().trim().max(256).optional(),
    error_code: z.string().trim().max(128).optional(),
    error_description: z.string().trim().max(1024).optional(),
    state: z.string().trim().max(512).optional(),
    token_hash: z.string().trim().min(1).max(512).optional(),
    type: z.enum(['signup', 'recovery', 'invite', 'magiclink', 'email_change', 'email']).optional(),
  })
  .strict();

export const whatsappHandshakeQuerySchema = z
  .object({
    'hub.mode': z.string().trim().min(1).max(64),
    'hub.verify_token': z.string().trim().min(1).max(256),
    'hub.challenge': z.string().trim().min(1).max(256),
  })
  .strict();

export const deleteAccountConfirmationSchema = z
  .object({
    confirmationText: z.literal('DELETE MY ACCOUNT', {
      message: 'Please type "DELETE MY ACCOUNT" exactly to confirm account closure.',
    }),
  })
  .strict();

export const checkoutPlanSchema = z.enum(['basic', 'pro'], {
  message: 'Invalid plan selected for checkout',
});

export const checkoutBillingCycleSchema = z.enum(['monthly', 'yearly'], {
  message: 'Invalid billing cycle selected',
});
