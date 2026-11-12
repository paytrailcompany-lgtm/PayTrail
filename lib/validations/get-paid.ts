import { z } from 'zod';
import { sanitizeAvatarUrl } from '@/lib/security/sanitize';

/**
 * Reserved slugs that cannot be used as creator handles to avoid route collisions
 * and administrative impersonation.
 */
export const RESERVED_HANDLES = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'billing',
  'brand',
  'brands',
  'careers',
  'checkout',
  'contact',
  'creator',
  'cron',
  'dashboard',
  'deal',
  'deals',
  'design-system',
  'docs',
  'feedback',
  'get-paid',
  'help',
  'home',
  'invoice',
  'invoices',
  'legal',
  'login',
  'logout',
  'milestone',
  'milestones',
  'null',
  'onboarding',
  'payments',
  'paytrail',
  'pricing',
  'privacy',
  'profile',
  'public',
  'reminder',
  'reminders',
  'report',
  'root',
  'security',
  'settings',
  'signin',
  'signout',
  'signup',
  'status',
  'studio',
  'support',
  'terms',
  'tools',
  'u',
  'undefined',
  'user',
  'users',
  'viral',
  'webhook',
  'webhooks',
  'whatsapp',
]);

/**
 * Basic blocklist of offensive and derogatory terms for creator handles
 */
export const OFFENSIVE_TERMS = new Set([
  'abuse',
  'asshole',
  'bitch',
  'bastard',
  'cunt',
  'dick',
  'douche',
  'fag',
  'faggot',
  'fuck',
  'hitler',
  'nazi',
  'nigger',
  'nigga',
  'pedophile',
  'porn',
  'pussy',
  'scam',
  'scammer',
  'slut',
  'whore',
]);

/**
 * Validates handle format and reserved status
 */
export function validateHandleString(raw: string): { valid: boolean; error?: string; clean?: string } {
  const clean = raw.trim().toLowerCase();

  if (clean.length < 3) {
    return { valid: false, error: 'Handle must be at least 3 characters long.' };
  }
  if (clean.length > 30) {
    return { valid: false, error: 'Handle cannot exceed 30 characters.' };
  }
  if (!/^[a-z0-9][a-z0-9_-]*[a-z0-9]$/.test(clean)) {
    return {
      valid: false,
      error: 'Handle can only contain lowercase letters, numbers, hyphens, and underscores, and cannot start or end with a symbol.',
    };
  }
  if (RESERVED_HANDLES.has(clean)) {
    return { valid: false, error: `The handle "${clean}" is reserved by the platform.` };
  }
  for (const term of OFFENSIVE_TERMS) {
    if (clean.includes(term)) {
      return { valid: false, error: 'Handle contains inappropriate or disallowed language.' };
    }
  }

  return { valid: true, clean };
}

export const rateCardItemSchema = z
  .object({
    id: z.string().min(1, 'Item ID required'),
    title: z
      .string()
      .trim()
      .min(2, 'Service title must be at least 2 characters')
      .max(80, 'Service title cannot exceed 80 characters'),
    description: z
      .string()
      .trim()
      .max(300, 'Description cannot exceed 300 characters')
      .optional()
      .or(z.literal('')),
    startingPriceINR: z
      .number()
      .nonnegative('Starting price cannot be negative')
      .max(100_000_000, 'Starting price is too large')
      .refine((v) => Number.isFinite(v), { message: 'Invalid starting price' }),
    deliverables: z
      .string()
      .trim()
      .max(200, 'Deliverables summary cannot exceed 200 characters')
      .optional()
      .or(z.literal('')),
  })
  .strict();

export type RateCardItem = z.infer<typeof rateCardItemSchema>;

export const getPaidSettingsSchema = z
  .object({
    handle: z
      .string()
      .trim()
      .superRefine((val, ctx) => {
        const res = validateHandleString(val);
        if (!res.valid) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: res.error || 'Invalid handle format',
          });
        }
      }),
    displayName: z
      .string()
      .trim()
      .min(2, 'Display name must be at least 2 characters')
      .max(60, 'Display name cannot exceed 60 characters'),
    bio: z
      .string()
      .trim()
      .max(300, 'Bio cannot exceed 300 characters')
      .optional()
      .or(z.literal('')),
    avatarUrl: z
      .string()
      .trim()
      .max(500, 'Avatar URL is too long')
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || sanitizeAvatarUrl(val) !== null, {
        message: 'Avatar URL must use HTTPS (or a /images/... asset path)',
      }),
    upiId: z
      .string()
      .trim()
      .max(100, 'UPI ID is too long')
      .optional()
      .or(z.literal('')),
    showUpi: z.boolean().default(true),
    rateCard: z.array(rateCardItemSchema).max(20, 'Maximum 20 services allowed on rate card'),
    noindex: z.boolean().default(false),
    hideBranding: z.boolean().default(false),
    isEnabled: z.boolean().default(false),
  })
  .strict();

export type GetPaidSettingsInput = z.infer<typeof getPaidSettingsSchema>;

export const workInquirySchema = z
  .object({
    brandName: z
      .string()
      .trim()
      .min(2, 'Brand or Company name is required')
      .max(100, 'Brand name cannot exceed 100 characters'),
    contactName: z
      .string()
      .trim()
      .min(2, 'Contact person name is required')
      .max(80, 'Contact name cannot exceed 80 characters'),
    contactEmail: z
      .string()
      .trim()
      .email('Please enter a valid work email address'),
    budgetINR: z
      .number()
      .nonnegative('Budget cannot be negative')
      .max(100_000_000, 'Budget is too large')
      .refine((v) => Number.isFinite(v), { message: 'Invalid budget amount' })
      .optional(),
    message: z
      .string()
      .trim()
      .min(10, 'Inquiry message must be at least 10 characters (e.g. campaign scope, timelines)')
      .max(2000, 'Message cannot exceed 2000 characters'),
    turnstileToken: z
      .string()
      .trim()
      .min(1, 'Bot protection verification is required'),
  })
  .strict();

export type WorkInquiryInput = z.infer<typeof workInquirySchema>;

export const abuseReportSchema = z
  .object({
    handle: z.string().trim().min(1, 'Handle is required').max(60),
    reason: z.enum(['impersonation', 'spam', 'offensive_content', 'fraud', 'other'], {
      message: 'Please select a valid report reason',
    }),
    details: z
      .string()
      .trim()
      .max(1000, 'Details cannot exceed 1000 characters')
      .optional()
      .or(z.literal('')),
  })
  .strict();

export type AbuseReportInput = z.infer<typeof abuseReportSchema>;
