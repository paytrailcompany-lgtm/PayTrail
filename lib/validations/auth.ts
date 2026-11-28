import { z } from 'zod';

export const loginSchema = z
  .object({
    email: z
      .string()
      .min(1, 'Email is required')
      .email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters'),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;

export const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name is too long'),
    businessName: z
      .string()
      .trim()
      .min(2, 'Business or brand display name is required')
      .max(100, 'Business name is too long'),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    isAdult: z
      .preprocess((val) => val === 'on' || val === true || val === 'true', z.boolean())
      .refine((val) => val === true, {
        message: 'You must confirm that you are 18 years of age or older.',
      }),
    acceptTermsAndPrivacy: z
      .preprocess((val) => val === 'on' || val === true || val === 'true', z.boolean())
      .refine((val) => val === true, {
        message: 'You must review and accept the Terms of Service & Privacy Notice.',
      }),
    optInMarketing: z
      .preprocess((val) => val === 'on' || val === true || val === 'true', z.boolean())
      .default(false),
    optInWhatsApp: z
      .preprocess((val) => val === 'on' || val === true || val === 'true', z.boolean())
      .default(false),
  })
  .strict();

export type SignupInput = z.infer<typeof signupSchema>;

export const forgotPasswordSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .email('Please enter a valid email address'),
  })
  .strict();

export const updatePasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password is too long')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string(),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

