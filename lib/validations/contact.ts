import { z } from 'zod';

export const contactInquirySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Please enter your name (minimum 2 characters)')
      .max(100, 'Name must be 100 characters or less'),
    email: z
      .string()
      .trim()
      .email('Please enter a valid email address')
      .max(255, 'Email must be 255 characters or less'),
    topic: z.enum(['billing', 'technical', 'feature_request', 'other'], {
      message: 'Please select a valid inquiry topic',
    }),
    message: z
      .string()
      .trim()
      .min(10, 'Message must be at least 10 characters long')
      .max(5000, 'Message must be 5000 characters or less'),
    honeypot: z.string().max(500).optional(),
    turnstileToken: z.string().max(4096).optional(),
  })
  .strict();

export type ContactInquiryInput = z.infer<typeof contactInquirySchema>;

export interface ContactActionResult {
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  ticketId?: string;
  rateLimited?: boolean;
  retryAfterSeconds?: number;
}

export const TOPIC_LABELS: Record<string, string> = {
  billing: 'Billing & Subscriptions',
  technical: 'Technical Support',
  feature_request: 'Feature Request & Feedback',
  other: 'General Inquiry',
};
