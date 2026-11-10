import { describe, it, expect, vi, beforeEach } from 'vitest';
import { submitContactInquiryAction } from './actions';
import { contactInquirySchema } from '@/lib/validations/contact';

// Mock Next.js headers
vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue({
    get: (key: string) => {
      if (key === 'x-forwarded-for') return '203.0.113.195';
      return null;
    },
  }),
}));

// Mock Supabase clients
const mockSupabaseInsert = vi.fn();
const mockSupabaseSelect = vi.fn();
const mockSupabaseSingle = vi.fn();

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: () => ({
      insert: (...args: unknown[]) => {
        mockSupabaseInsert(...args);
        return {
          select: () => ({
            single: () =>
              Promise.resolve({
                data: {
                  id: '00000000-0000-0000-0000-000000000123',
                  created_at: '2026-11-09T01:00:00.000Z',
                },
                error: null,
              }),
          }),
        };
      },
    }),
  }),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn().mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
    },
  }),
}));

// Mock rate limiting
const mockCheckRateLimit = vi.fn();
vi.mock('@/lib/security/ratelimit', () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
}));

// Mock Turnstile
const mockVerifyTurnstile = vi.fn();
vi.mock('@/lib/security/turnstile', () => ({
  verifyTurnstileToken: (...args: unknown[]) => mockVerifyTurnstile(...args),
  isTurnstileConfigured: () => true,
}));

// Mock Resend
const mockSendEmail = vi.fn().mockResolvedValue({ data: { id: 'msg_123' }, error: null });
vi.mock('resend', () => {
  return {
    Resend: class {
      emails = {
        send: (...args: unknown[]) => mockSendEmail(...args),
      };
    },
  };
});

describe('Contact Form & Support Desk (Step 2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({
      success: true,
      limit: 10,
      remaining: 9,
      reset: Math.floor(Date.now() / 1000) + 3600,
    });
    mockVerifyTurnstile.mockResolvedValue({ success: true });
    process.env.RESEND_API_KEY = 're_test_key_123';
    process.env.OWNER_NOTIFY_EMAIL = 'owner@paytrail.in';
    process.env.RESEND_FROM_EMAIL = 'PayTrail Support <billing@notifications.paytrail.today>';
  });

  describe('contactInquirySchema validation', () => {
    it('validates a correct inquiry submission', () => {
      const valid = {
        name: 'Kunal Sharma',
        email: 'kunal@example.com',
        topic: 'billing',
        message: 'I have a question regarding the Pro plan subscription invoice.',
      };
      const res = contactInquirySchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects short names (< 2 characters)', () => {
      const invalid = {
        name: 'K',
        email: 'kunal@example.com',
        topic: 'billing',
        message: 'I have a question regarding my account.',
      };
      const res = contactInquirySchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });

    it('rejects invalid email formats', () => {
      const invalid = {
        name: 'Kunal Sharma',
        email: 'not-an-email',
        topic: 'technical',
        message: 'My WhatsApp automated reminder did not trigger.',
      };
      const res = contactInquirySchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });

    it('rejects invalid or empty topics', () => {
      const invalid = {
        name: 'Kunal Sharma',
        email: 'kunal@example.com',
        topic: 'invalid_topic_name',
        message: 'General inquiry details.',
      };
      const res = contactInquirySchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });

    it('rejects short messages (< 10 characters)', () => {
      const invalid = {
        name: 'Kunal Sharma',
        email: 'kunal@example.com',
        topic: 'other',
        message: 'Too short',
      };
      const res = contactInquirySchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });
  });

  describe('submitContactInquiryAction execution', () => {
    it('silently discards spam bots when honeypot field is filled', async () => {
      const botPayload = {
        name: 'Bot Spammer',
        email: 'spam@botnet.ru',
        topic: 'billing' as const,
        message: 'Buy cheap seo backlinks now for free!!',
        honeypot: 'https://evil-botnet.ru',
      };

      const res = await submitContactInquiryAction(botPayload);

      expect(res.success).toBe(true);
      // DB insert and email send should NOT be called
      expect(mockSupabaseInsert).not.toHaveBeenCalled();
      expect(mockSendEmail).not.toHaveBeenCalled();
    });

    it('blocks request when IP rate limit is exceeded', async () => {
      mockCheckRateLimit.mockImplementation((key: string) => {
        if (key.startsWith('inquiry_ip:')) {
          return Promise.resolve({ success: false, limit: 5, remaining: 0, reset: 12345 });
        }
        return Promise.resolve({ success: true, limit: 10, remaining: 9, reset: 12345 });
      });

      const res = await submitContactInquiryAction({
        name: 'Kunal Sharma',
        email: 'kunal@example.com',
        topic: 'technical',
        message: 'Experiencing an issue with late fee calculation.',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Too many requests from your connection');
      expect(mockSupabaseInsert).not.toHaveBeenCalled();
    });

    it('blocks request when email rate limit is exceeded', async () => {
      mockCheckRateLimit.mockImplementation((key: string) => {
        if (key.startsWith('inquiry_email:')) {
          return Promise.resolve({ success: false, limit: 3, remaining: 0, reset: 12345 });
        }
        return Promise.resolve({ success: true, limit: 10, remaining: 9, reset: 12345 });
      });

      const res = await submitContactInquiryAction({
        name: 'Kunal Sharma',
        email: 'kunal@example.com',
        topic: 'technical',
        message: 'Experiencing an issue with late fee calculation.',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Too many support requests submitted for this email address');
      expect(mockSupabaseInsert).not.toHaveBeenCalled();
    });

    it('successfully processes legitimate inquiry and sends emails', async () => {
      const validPayload = {
        name: 'Pooja Verma',
        email: 'pooja@creator.in',
        topic: 'billing' as const,
        message: 'Could you clarify the 18% GST calculation on my recent brand invoice?',
        turnstileToken: 'test_turnstile_pass',
      };

      const res = await submitContactInquiryAction(validPayload);

      expect(res.success).toBe(true);
      expect(res.ticketId).toBe('00000000-0000-0000-0000-000000000123');

      // Verify DB insert record structure
      expect(mockSupabaseInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Pooja Verma',
          email: 'pooja@creator.in',
          subject: '[Billing & Subscriptions] Support Request from Pooja Verma',
          status: 'open',
        })
      );

      // Verify email dispatches (owner notification + submitter receipt)
      expect(mockSendEmail).toHaveBeenCalledTimes(2);

      // Owner alert email check:
      expect(mockSendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['owner@paytrail.in'],
          replyTo: 'pooja@creator.in',
          subject: '[PayTrail Support] [Billing & Subscriptions] Pooja Verma',
        })
      );

      // Submitter receipt email check:
      expect(mockSendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['pooja@creator.in'],
          subject: expect.stringContaining("We've received your message"),
        })
      );
    });

    it('retries with onboarding@resend.dev if primary domain sender is rejected by Resend', async () => {
      mockSendEmail
        .mockResolvedValueOnce({ data: null, error: { message: 'The notifications.paytrail.today domain is not verified.' } })
        .mockResolvedValueOnce({ data: { id: 'msg_retry_owner' }, error: null })
        .mockResolvedValueOnce({ data: null, error: { message: 'The notifications.paytrail.today domain is not verified.' } })
        .mockResolvedValueOnce({ data: { id: 'msg_retry_user' }, error: null });

      const res = await submitContactInquiryAction({
        name: 'Aarav Patel',
        email: 'aarav@creator.in',
        topic: 'technical',
        message: 'Testing fallback sender retry when domain is not yet verified.',
        turnstileToken: 'test_turnstile_pass',
      });

      expect(res.success).toBe(true);
      expect(mockSendEmail).toHaveBeenCalledTimes(4);
      expect(mockSendEmail).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          from: 'PayTrail Support <onboarding@resend.dev>',
          to: ['owner@paytrail.in'],
        })
      );
    });
  });
});
