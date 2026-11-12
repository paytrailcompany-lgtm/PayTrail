import { z } from 'zod';

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export type IndianState = (typeof INDIAN_STATES)[number];

// Standard Indian GSTIN Regex (15 characters)
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

// Standard 6-digit Indian Postal PIN Code
const PIN_CODE_REGEX = /^[1-9][0-9]{5}$/;

// Indian mobile phone regex (10 digits, optional +91 or 0 prefix)
const PHONE_REGEX = /^(?:\+91|0)?[6-9]\d{9}$/;

export const billingFormSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name cannot exceed 100 characters'),
    email: z
      .string()
      .trim()
      .email('Please enter a valid billing email address')
      .max(255, 'Email cannot exceed 255 characters'),
    phone: z
      .string()
      .trim()
      .regex(PHONE_REGEX, 'Please enter a valid 10-digit Indian mobile number'),
    businessName: z
      .string()
      .trim()
      .max(150, 'Business name cannot exceed 150 characters')
      .optional()
      .default(''),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .refine(
        (val) => !val || GSTIN_REGEX.test(val),
        'Invalid GSTIN format (e.g. 29ABCDE1234F1Z5)'
      ),
    addressLine1: z
      .string()
      .trim()
      .min(3, 'Address line 1 is required')
      .max(200, 'Address cannot exceed 200 characters'),
    addressLine2: z
      .string()
      .trim()
      .max(200, 'Address line 2 cannot exceed 200 characters')
      .optional()
      .default(''),
    city: z
      .string()
      .trim()
      .min(2, 'City is required')
      .max(100, 'City cannot exceed 100 characters'),
    state: z.enum(INDIAN_STATES, {
      message: 'Please select an Indian state from the list',
    }),
    postalCode: z
      .string()
      .trim()
      .regex(PIN_CODE_REGEX, 'Please enter a valid 6-digit PIN code'),
    country: z
      .string()
      .trim()
      .default('India'),
    acceptTerms: z.literal(true, {
      message: 'You must accept the Terms of Service and Privacy Policy to continue',
    }),
  })
  .strict();

export type BillingFormValues = z.infer<typeof billingFormSchema>;
