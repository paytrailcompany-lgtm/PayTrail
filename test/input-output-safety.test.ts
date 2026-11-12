import { describe, it, expect, vi, beforeEach } from 'vitest';
import { brandSchema, contactSchema } from '@/lib/validations/brand';
import { getPaidSettingsSchema, workInquirySchema } from '@/lib/validations/get-paid';
import { contactInquirySchema } from '@/lib/validations/contact';
import { dealSchema } from '@/lib/validations/deal';
import { invoiceFormSchema } from '@/lib/validations/invoice';
import { brandApproveSchema } from '@/lib/validations/portal';
import { sanitizeWhatsAppTemplateParam, serializeJsonLd } from '@/lib/security/sanitize';

const { mockSendEmail, mockSupportInsert } = vi.hoisted(() => ({
  mockSendEmail: vi.fn().mockResolvedValue({ data: { id: 'msg_test_xss' }, error: null }),
  mockSupportInsert: vi.fn(),
}));

vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue({
    get: (key: string) => (key === 'x-real-ip' ? '198.51.100.12' : null),
  }),
  cookies: vi.fn().mockResolvedValue({
    get: () => undefined,
  }),
}));

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: vi.fn(() => ({
    from: vi.fn(() => ({
      insert: (row: unknown) => {
        mockSupportInsert(row);
        return {
          select: () => ({
            single: () =>
              Promise.resolve({
                data: { id: '11111111-1111-4111-8111-111111111111', created_at: '2026-11-10T00:00:00Z' },
                error: null,
              }),
          }),
        };
      },
    })),
  })),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn().mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
    },
  }),
}));

vi.mock('@/lib/security/ratelimit', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ success: true, limit: 10, remaining: 9, reset: 999999 }),
}));

vi.mock('@/lib/security/turnstile', () => ({
  isTurnstileConfigured: () => false,
  verifyTurnstileToken: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('resend', () => ({
  Resend: class {
    emails = {
      send: (...args: unknown[]) => mockSendEmail(...args),
    };
  },
}));

vi.mock('@/lib/security/admin-guard', () => ({
  getVerifiedAdminContext: vi.fn().mockResolvedValue({
    user: { id: '00000000-0000-0000-0000-000000000001' },
  }),
  assertFreshMfaForSensitiveAction: vi.fn().mockResolvedValue({
    user: { id: '00000000-0000-0000-0000-000000000001' },
  }),
}));

import { submitContactInquiryAction } from '@/app/contact/actions';
import { sendReminderEmail } from '@/lib/resend';
import {
  revealCustomerSensitiveDataAction,
  overrideCustomerPlanAction,
  toggleFreezeAccountAction,
} from '@/app/(admin)/admin/users/actions';
import {
  toggleFeatureFlagAction,
  moderateLinkPageAction,
  saveStudioGuideAction,
} from '@/app/(admin)/admin/actions-platform';

describe('Group C Input/Output Safety & XSS Protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RESEND_API_KEY = 're_test_mock_key_123';
    process.env.OWNER_NOTIFY_EMAIL = 'owner@paytrail.today';
    process.env.RESEND_FROM_EMAIL = 'PayTrail Support <billing@notifications.paytrail.today>';
    process.env.NEXT_PUBLIC_APP_URL = 'https://paytrail.today';
  });

  describe('1. Click-XSS & URL Scheme Rejection (HIGH-07)', () => {
    it('rejects javascript://comment?%0aalert(1), data:, vbscript:, and file: in brandSchema.website', () => {
      const payloads = [
        'javascript:alert(1)',
        'javascript://comment?%0aalert(1)',
        'JAVASCRIPT:alert(document.cookie)',
        'data:text/html,<script>alert(1)</script>',
        'vbscript:msgbox(1)',
        'file:///etc/passwd',
        '//evil.example/phish',
        'https://javascript',
      ];

      for (const website of payloads) {
        const res = brandSchema.safeParse({
          name: 'Test Brand',
          category: 'D2C & Consumer Goods',
          website,
        });
        expect(res.success).toBe(false);
      }
    });

    it('rejects unsafe avatarUrl schemes in getPaidSettingsSchema', () => {
      const unsafeUrls = [
        'javascript:alert(1)',
        'data:image/svg+xml,<svg onload=alert(1)>',
        'http://insecure.example/avatar.png',
        'https://127.0.0.1/ssrf.png',
      ];

      for (const avatarUrl of unsafeUrls) {
        const res = getPaidSettingsSchema.safeParse({
          handle: 'valid_creator',
          displayName: 'Creator',
          avatarUrl,
          rateCard: [],
        });
        expect(res.success).toBe(false);
      }
    });
  });

  describe('2. Strict Zod Schemas Prevent Mass Assignment (LOW-03)', () => {
    it('rejects unexpected injected keys (e.g. user_id, role, plan) across schemas', () => {
      expect(
        brandSchema.safeParse({
          name: 'Valid Brand',
          category: 'Tech & Electronics',
          website: 'brand.in',
          created_by: 'attacker-id',
        }).success
      ).toBe(false);

      expect(
        contactSchema.safeParse({
          brandId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
          name: 'Finance Rep',
          role: 'finance',
          email: 'fin@brand.in',
          user_id: 'victim-id',
        }).success
      ).toBe(false);

      expect(
        dealSchema.safeParse({
          brandId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
          campaignName: 'Q4 Deal',
          deliverables: '1 YouTube integration',
          amountRupees: 50000,
          is_paid: true,
        }).success
      ).toBe(false);

      expect(
        invoiceFormSchema.safeParse({
          deal_id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
          invoice_number: 'INV-001',
          issue_date: '2026-11-01',
          due_date: '2026-11-15',
          gst_rate: 18,
          tds_rate: 10,
          is_intra_state: false,
          line_items: [{ id: '1', description: 'Video', quantity: 1, unit_price_rupees: 50000 }],
          status: 'paid',
        }).success
      ).toBe(false);

      expect(
        contactInquirySchema.safeParse({
          name: 'Creator',
          email: 'creator@example.com',
          topic: 'billing',
          message: 'Question about invoice GST.',
          status: 'closed',
        }).success
      ).toBe(false);

      expect(
        workInquirySchema.safeParse({
          brandName: 'Acme Corp',
          contactName: 'Manager',
          contactEmail: 'mgr@acme.com',
          message: 'Campaign outreach message long enough.',
          turnstileToken: 'tok_123',
          user_id: 'victim',
        }).success
      ).toBe(false);

      expect(
        brandApproveSchema.safeParse({
          notes: 'Approved',
          invoice_status: 'paid',
        }).success
      ).toBe(false);
    });
  });

  describe('3. HTML Email & JSON-LD XSS Escaping (HIGH-09 & Area 7)', () => {
    it('escapes XSS payloads in contact form HTML emails while preserving raw inert text for React UI', async () => {
      const res = await submitContactInquiryAction({
        name: '<img src=x onerror=alert(1)>',
        email: 'attacker@example.com',
        topic: 'other',
        message: 'Hello <script>alert("xss")</script> & details',
      });

      expect(res.success).toBe(true);
      expect(mockSupportInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          name: '<img src=x onerror=alert(1)>',
          message: 'Hello <script>alert("xss")</script> & details',
        })
      );

      expect(mockSendEmail).toHaveBeenCalledTimes(2);
      const ownerHtml = mockSendEmail.mock.calls[0][0].html as string;
      const receiptHtml = mockSendEmail.mock.calls[1][0].html as string;
      expect(ownerHtml).not.toContain('<script>alert');
      expect(ownerHtml).not.toContain('<img src=x');
      expect(ownerHtml).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;&#x2F;script&gt;');
      expect(receiptHtml).not.toContain('<img src=x');
      expect(receiptHtml).toContain('&lt;img src&#x3D;x onerror&#x3D;alert(1)&gt;');
    });

    it('escapes XSS in reminder emails and sanitizes email header CRLF injection', async () => {
      await sendReminderEmail({
        recipient: { name: '<b>Brand</b>', email: 'fin@brand.in', role: 'finance' },
        creator: {
          full_name: 'Alice <script>alert(1)</script>',
          business_name: 'Alice Studio',
          upi_id: 'alice@upi',
        },
        deal: {
          id: 'deal-1',
          campaign_name: 'Launch\r\nBcc: evil@attacker.tld <img src=x onerror=1>',
          deliverables: '1 Video',
        },
        milestone: {
          id: 'ms-1',
          label: 'advance',
          custom_label: null,
          amount_paise: 100000,
          due_date: '2026-11-20',
          daysDiff: -2,
        },
        offsetDays: -2,
      });

      const emailArg = mockSendEmail.mock.calls[0][0];
      expect(emailArg.subject).not.toContain('\r');
      expect(emailArg.subject).not.toContain('\n');
      expect(emailArg.html).not.toContain('<script>');
      expect(emailArg.html).not.toContain('<img src=x');
    });

    it('prevents </script> injection inside serialized JSON-LD and strips control chars for WhatsApp', () => {
      const json = serializeJsonLd({ name: 'Acme </script><script>alert(1)</script>' });
      expect(json).not.toContain('</script>');
      expect(sanitizeWhatsAppTemplateParam('Brand\r\nEvil\t   Injection     Test')).toBe(
        'Brand Evil   Injection   Test'
      );
    });
  });

  describe('4. Admin Server Action Zod Validation (MEDIUM-03)', () => {
    it('rejects non-UUID IDs, invalid flags, invalid slugs, and empty reasons in admin actions', async () => {
      expect((await revealCustomerSensitiveDataAction('not-a-uuid', 'valid reason')).error).toBeDefined();
      expect((await overrideCustomerPlanAction('not-a-uuid', 'pro', 'valid reason')).error).toBeDefined();
      expect(
        (await toggleFreezeAccountAction('00000000-0000-4000-8000-000000000001', true, '')).error
      ).toContain('reason');
      expect((await toggleFeatureFlagAction('Bad Flag! Key', true)).error).toContain('Invalid');
      expect((await moderateLinkPageAction('../etc', true, 'fraud')).error).toBeDefined();
      expect(
        (
          await saveStudioGuideAction({
            slug: 'INVALID SLUG!',
            title: 'Test Guide',
            topic: 'hooks',
            summary: 'Summary',
            body: 'Enough body content here.',
            read_time_mins: 5,
            tier_required: 'free',
            status: 'published',
            sort_order: 1,
          })
        ).error
      ).toBeDefined();
    });
  });
});
