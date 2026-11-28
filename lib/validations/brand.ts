import { z } from 'zod';
import { sanitizeHttpUrl } from '@/lib/security/sanitize';

export const BRAND_CATEGORIES = [
  'D2C & Consumer Goods',
  'Tech & Electronics',
  'Beauty & Personal Care',
  'Fashion & Apparel',
  'Food & Beverage',
  'Fintech & Financial Services',
  'EdTech & Learning',
  'Fitness & Health',
  'Gaming & Entertainment',
  'Travel & Hospitality',
  'Agency & Media House',
  'Other',
] as const;

export type BrandCategory = (typeof BRAND_CATEGORIES)[number];

export const brandSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Brand name must be at least 2 characters')
      .max(100, 'Brand name cannot exceed 100 characters'),
    category: z.enum(BRAND_CATEGORIES, {
      message: 'Please select a valid industry category',
    }),
    website: z
      .string()
      .trim()
      .max(500, 'Website URL cannot exceed 500 characters')
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || sanitizeHttpUrl(val) !== null, {
        message: 'Please enter a valid http/https website URL (e.g. brand.in or https://brand.com)',
      }),
  })
  .strict();

export type BrandInput = z.infer<typeof brandSchema>;

export const CONTACT_ROLES = [
  { value: 'finance', label: 'Accounts & Finance', badge: 'Payment Contact' },
  { value: 'marketing', label: 'Brand / Marketing Manager', badge: 'Campaigns' },
  { value: 'agency', label: 'Media Agency Rep', badge: 'Agency' },
  { value: 'manager', label: 'Talent / Creator Manager', badge: 'Representation' },
] as const;

export type ContactRoleType = 'finance' | 'marketing' | 'agency' | 'manager';

// Indian phone regex: optional +91 or 0, followed by 10 digits starting with 6-9
export const PHONE_REGEX = /^(?:(?:\+|0{0,2})91(\s*[-]\s*)?|[0]?)?[6789]\d{9}$/;

export const contactSchema = z
  .object({
    brandId: z.string().uuid('Invalid Brand ID'),
    name: z
      .string()
      .trim()
      .min(2, 'Contact name must be at least 2 characters')
      .max(100, 'Name cannot exceed 100 characters'),
    role: z.enum(['marketing', 'finance', 'agency', 'manager'] as const, {
      message: 'Please select a valid contact role',
    }),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required for follow-up reminders')
      .email('Please enter a valid email address'),
    phone: z
      .string()
      .trim()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || PHONE_REGEX.test(val.replace(/[\s-]/g, '')), {
        message: 'Enter a valid 10-digit mobile number (e.g. 9876543210 or +91 9876543210)',
      }),
    consentWarranty: z
      .preprocess((val) => val === true || val === 'true' || val === 'on', z.boolean())
      .optional(),
  })
  .strict();

export const createContactSchema = contactSchema.extend({
  consentWarranty: z
    .preprocess((val) => val === true || val === 'true' || val === 'on', z.boolean())
    .refine((val) => val === true, {
      message:
        "You must confirm your lawful authority or commercial relationship to share this person's contact details for payment reminders.",
    }),
});

export type ContactInput = z.infer<typeof contactSchema>;
export type CreateContactInput = z.infer<typeof createContactSchema>;
