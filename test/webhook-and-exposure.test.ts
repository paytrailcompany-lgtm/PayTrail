import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';

const {
  mockRecordProcessedWebhook,
  mockSendSecurityAlert,
  mockRateLimitWebhook,
  mockSendCustomerWelcomeEmail,
  mockSendOwnerSubscriberAlert,
  mockLoggerInfo,
  mockLoggerWarn,
  mockLoggerError,
  dbState,
  supabaseMock,
} = vi.hoisted(() => {
  const dbState = {
    invoiceRow: null as { id: string; status: string; total_paise: number } | null,
    pendingRow: null as {
      user_id: string;
      plan: string;
      billing_cycle: string;
      total_paise: number;
    } | null,
    existingSubRow: null as { user_id: string; plan: string; billing_cycle: string } | null,
    billingProfileRow: {
      email: 'creator@example.com',
      full_name: 'Test Creator',
      phone: '9876543210',
      business_name: 'Creator Studio',
      city: 'Mumbai',
      state: 'Maharashtra',
    } as Record<string, unknown> | null,
    invoiceUpdates: [] as Array<{ payload: Record<string, unknown>; eqId: unknown; neqStatus?: unknown }>,
    profileUpdates: [] as Array<{ payload: Record<string, unknown>; eqId: unknown }>,
    subscriptionUpserts: [] as Array<Record<string, unknown>>,
  };

  const makeSelectChain = (rowGetter: () => unknown) => ({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => ({ data: rowGetter(), error: null }),
      }),
    }),
  });

  const supabaseMock = {
    from: vi.fn((table: string) => {
      if (table === 'invoices') {
        return {
          ...makeSelectChain(() => dbState.invoiceRow),
          update: (payload: Record<string, unknown>) => ({
            eq: (_col: string, idVal: unknown) => {
              const chain = {
                neq: async (_col2: string, neqVal: unknown) => {
                  dbState.invoiceUpdates.push({ payload, eqId: idVal, neqStatus: neqVal });
                  return { error: null };
                },
              };
              return chain;
            },
          }),
        };
      }
      if (table === 'pending_checkout') {
        return {
          ...makeSelectChain(() => dbState.pendingRow),
          update: () => ({ eq: async () => ({ error: null }) }),
        };
      }
      if (table === 'subscriptions') {
        return {
          ...makeSelectChain(() => dbState.existingSubRow),
          upsert: async (row: Record<string, unknown>) => {
            dbState.subscriptionUpserts.push(row);
            return { error: null };
          },
          update: () => ({ eq: async () => ({ error: null }) }),
        };
      }
      if (table === 'profiles') {
        return {
          update: (payload: Record<string, unknown>) => ({
            eq: async (_col: string, idVal: unknown) => {
              dbState.profileUpdates.push({ payload, eqId: idVal });
              return { error: null };
            },
          }),
        };
      }
      if (table === 'billing_profiles') {
        return makeSelectChain(() => dbState.billingProfileRow);
      }
      return makeSelectChain(() => null);
    }),
  };

  return {
    mockRecordProcessedWebhook: vi.fn().mockResolvedValue({ isDuplicate: false }),
    mockSendSecurityAlert: vi.fn().mockResolvedValue(undefined),
    mockRateLimitWebhook: vi.fn().mockResolvedValue({ success: true }),
    mockSendCustomerWelcomeEmail: vi.fn().mockResolvedValue({ success: true }),
    mockSendOwnerSubscriberAlert: vi.fn().mockResolvedValue({ success: true }),
    mockLoggerInfo: vi.fn(),
    mockLoggerWarn: vi.fn(),
    mockLoggerError: vi.fn(),
    dbState,
    supabaseMock,
  };
});

vi.mock('@/lib/security/webhooks', async () => {
  const actual = await vi.importActual<typeof import('@/lib/security/webhooks')>('@/lib/security/webhooks');
  return {
    ...actual,
    recordProcessedWebhook: mockRecordProcessedWebhook,
  };
});

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: vi.fn(() => supabaseMock),
}));

vi.mock('@/lib/security/ratelimit', () => ({
  rateLimitWebhook: mockRateLimitWebhook,
}));

vi.mock('@/lib/security/alerts', () => ({
  sendSecurityAlert: mockSendSecurityAlert,
}));

vi.mock('@/lib/billing-emails', () => ({
  sendCustomerWelcomeEmail: mockSendCustomerWelcomeEmail,
  sendOwnerSubscriberAlert: mockSendOwnerSubscriberAlert,
  sendPaymentFailedEmail: vi.fn().mockResolvedValue({ success: true }),
  sendSubscriptionCancelledEmail: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    info: mockLoggerInfo,
    warn: mockLoggerWarn,
    error: mockLoggerError,
    debug: vi.fn(),
  },
  redactSensitiveData: (v: unknown) => v,
}));

import { POST as razorpayWebhookPost } from '@/app/api/webhooks/razorpay/route';
import { POST as reminderCronPost } from '@/app/api/cron/reminders/route';
import { sendReminderEmail } from '@/lib/resend';
import sitemap from '@/app/sitemap';
import robots from '@/app/robots';
import DesignSystemPage from '@/app/design-system/page';

const WEBHOOK_SECRET = 'rzp_webhook_test_secret_123456';

function signedWebhookRequest(body: string, extraHeaders: Record<string, string> = {}) {
  const signature = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(body)
    .digest('hex');

  return new NextRequest('https://paytrail.in/api/webhooks/razorpay', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-razorpay-signature': signature,
      'x-real-ip': '198.51.100.42',
      ...extraHeaders,
    },
    body,
  });
}

describe('Group E Security Hardening: Webhooks, Logging & Production Exposure', () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...origEnv, RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET };
    dbState.invoiceRow = null;
    dbState.pendingRow = null;
    dbState.existingSubRow = null;
    dbState.invoiceUpdates = [];
    dbState.profileUpdates = [];
    dbState.subscriptionUpserts = [];
    mockRecordProcessedWebhook.mockResolvedValue({ isDuplicate: false });
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  describe('Razorpay Webhook Replay & Validation', () => {
    it('rejects malformed JSON with 400 even when HMAC signature matches', async () => {
      const req = signedWebhookRequest('{not-valid-json');
      const res = await razorpayWebhookPost(req);
      expect(res.status).toBe(400);
    });

    it('uses x-razorpay-event-id when provided and falls back to deterministic sha256 (never Date.now)', async () => {
      const body = JSON.stringify({ event: 'order.paid', payload: {} });

      await razorpayWebhookPost(signedWebhookRequest(body, { 'x-razorpay-event-id': 'evt_hdr_001' }));
      expect(mockRecordProcessedWebhook).toHaveBeenCalledWith(
        'razorpay',
        'evt_hdr_001',
        'order.paid',
        body
      );

      mockRecordProcessedWebhook.mockClear();
      await razorpayWebhookPost(signedWebhookRequest(body));
      await razorpayWebhookPost(signedWebhookRequest(body));

      const firstId = mockRecordProcessedWebhook.mock.calls[0][1];
      const secondId = mockRecordProcessedWebhook.mock.calls[1][1];
      expect(firstId).toMatch(/^rzp_sha256_[a-f0-9]{64}$/);
      expect(secondId).toBe(firstId);
    });

    it('short-circuits replayed events cleanly without mutating records', async () => {
      mockRecordProcessedWebhook.mockResolvedValueOnce({ isDuplicate: true });
      dbState.invoiceRow = { id: 'inv-1', status: 'sent', total_paise: 50000 };

      const body = JSON.stringify({
        id: 'evt_replay_1',
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_1',
              currency: 'INR',
              amount: 50000,
              notes: { invoice_id: 'inv-1' },
            },
          },
        },
      });

      const res = await razorpayWebhookPost(signedWebhookRequest(body));
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.status).toBe('duplicate_ignored');
      expect(dbState.invoiceUpdates).toHaveLength(0);
    });

    it('rejects wrong-currency, underpaid, and cancelled invoice captures and alerts security team', async () => {
      // 1. Non-INR currency
      dbState.invoiceRow = { id: 'inv-usd', status: 'sent', total_paise: 50000 };
      await razorpayWebhookPost(
        signedWebhookRequest(
          JSON.stringify({
            id: 'evt_usd',
            event: 'payment.captured',
            payload: {
              payment: { entity: { id: 'pay_u', currency: 'USD', amount: 50000, notes: { invoice_id: 'inv-usd' } } },
            },
          })
        )
      );
      expect(dbState.invoiceUpdates).toHaveLength(0);
      expect(mockSendSecurityAlert).toHaveBeenCalled();

      // 2. Partial / underpaid amount (500 paise vs 50000 required)
      mockSendSecurityAlert.mockClear();
      dbState.invoiceRow = { id: 'inv-under', status: 'sent', total_paise: 50000 };
      await razorpayWebhookPost(
        signedWebhookRequest(
          JSON.stringify({
            id: 'evt_under',
            event: 'payment.captured',
            payload: {
              payment: { entity: { id: 'pay_low', currency: 'INR', amount: 500, notes: { invoice_id: 'inv-under' } } },
            },
          })
        )
      );
      expect(dbState.invoiceUpdates).toHaveLength(0);
      expect(mockSendSecurityAlert).toHaveBeenCalled();

      // 3. Cancelled invoice cannot be marked paid
      mockSendSecurityAlert.mockClear();
      dbState.invoiceRow = { id: 'inv-cancel', status: 'cancelled', total_paise: 50000 };
      await razorpayWebhookPost(
        signedWebhookRequest(
          JSON.stringify({
            id: 'evt_cancel',
            event: 'payment.captured',
            payload: {
              payment: { entity: { id: 'pay_can', currency: 'INR', amount: 50000, notes: { invoice_id: 'inv-cancel' } } },
            },
          })
        )
      );
      expect(dbState.invoiceUpdates).toHaveLength(0);
      expect(mockSendSecurityAlert).toHaveBeenCalled();
    });

    it('marks sent invoice paid only when INR amount meets or exceeds total_paise', async () => {
      dbState.invoiceRow = { id: 'inv-ok', status: 'sent', total_paise: 118000 };
      const res = await razorpayWebhookPost(
        signedWebhookRequest(
          JSON.stringify({
            id: 'evt_ok',
            event: 'payment.captured',
            payload: {
              payment: { entity: { id: 'pay_ok', currency: 'INR', amount: 118000, notes: { invoice_id: 'inv-ok' } } },
            },
          })
        )
      );

      expect(res.status).toBe(200);
      expect(dbState.invoiceUpdates).toHaveLength(1);
      expect(dbState.invoiceUpdates[0].payload.status).toBe('paid');
      expect(dbState.invoiceUpdates[0].neqStatus).toBe('cancelled');
    });

    it('rejects subscription activation when notes.user_id mismatches pending_checkout or payment is underpaid', async () => {
      dbState.pendingRow = {
        user_id: 'user-legit',
        plan: 'pro',
        billing_cycle: 'monthly',
        total_paise: 94282,
      };

      // User mismatch
      await razorpayWebhookPost(
        signedWebhookRequest(
          JSON.stringify({
            id: 'evt_sub_mismatch',
            event: 'subscription.activated',
            payload: {
              subscription: {
                entity: { id: 'sub_1', notes: { user_id: 'user-attacker', plan: 'pro' } },
              },
            },
          })
        )
      );
      expect(dbState.profileUpdates).toHaveLength(0);
      expect(dbState.subscriptionUpserts).toHaveLength(0);
      expect(mockSendSecurityAlert).toHaveBeenCalled();

      // Underpaid subscription payment
      mockSendSecurityAlert.mockClear();
      await razorpayWebhookPost(
        signedWebhookRequest(
          JSON.stringify({
            id: 'evt_sub_underpaid',
            event: 'subscription.activated',
            payload: {
              subscription: {
                entity: { id: 'sub_1', notes: { user_id: 'user-legit', plan: 'basic' } },
              },
              payment: { entity: { id: 'pay_sub_low', currency: 'INR', amount: 100 } },
            },
          })
        )
      );
      expect(dbState.profileUpdates).toHaveLength(0);
      expect(dbState.subscriptionUpserts).toHaveLength(0);
      expect(mockSendSecurityAlert).toHaveBeenCalled();

      // Valid activation uses authoritative pending_checkout tier ('pro') even if notes say 'basic'
      await razorpayWebhookPost(
        signedWebhookRequest(
          JSON.stringify({
            id: 'evt_sub_valid',
            event: 'subscription.activated',
            payload: {
              subscription: {
                entity: { id: 'sub_1', customer_id: 'cust_1', notes: { user_id: 'user-legit', plan: 'basic' } },
              },
              payment: { entity: { id: 'pay_sub_ok', currency: 'INR', amount: 94282 } },
            },
          })
        )
      );
      expect(dbState.profileUpdates).toHaveLength(1);
      expect(dbState.profileUpdates[0]).toEqual({
        eqId: 'user-legit',
        payload: expect.objectContaining({ plan: 'pro' }),
      });
      expect(dbState.subscriptionUpserts).toHaveLength(1);
      expect(dbState.subscriptionUpserts[0].plan).toBe('pro');
    });
  });

  describe('PII-Free Logging & Generic Production Errors', () => {
    it('never logs raw recipient email or payout amounts during mock reminder dispatch', async () => {
      delete process.env.RESEND_API_KEY;
      await sendReminderEmail({
        recipient: { name: 'Finance Mgr', email: 'secret-brand@example.com', role: 'finance' },
        creator: { full_name: 'Creator A', business_name: 'Studio A', upi_id: 'a@upi' },
        deal: { id: 'deal-99', campaign_name: 'Campaign X', deliverables: 'Reel' },
        milestone: {
          id: 'ms-99',
          label: 'advance',
          custom_label: null,
          amount_paise: 250000,
          due_date: '2026-12-01',
          daysDiff: 2,
        },
        offsetDays: 2,
      });

      const loggedText = JSON.stringify(mockLoggerInfo.mock.calls);
      expect(loggedText).not.toContain('secret-brand@example.com');
      expect(loggedText).not.toContain('250000');
      expect(loggedText).toContain('deal-99');
    });

    it('masks internal service initialization error messages in reminder cron when NODE_ENV=production', async () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      process.env.CRON_SECRET = 'cron-secret-1234567890';
      const { createServiceClient } = await import('@/lib/supabase/service');
      vi.mocked(createServiceClient).mockImplementationOnce(() => {
        throw new Error('FATAL postgres connection string leaked');
      });

      const req = new NextRequest('https://paytrail.in/api/cron/reminders', {
        method: 'POST',
        headers: { Authorization: 'Bearer cron-secret-1234567890' },
      });
      const res = await reminderCronPost(req);
      const body = await res.json();

      expect(res.status).toBe(500);
      expect(body.error).toBe('Service initialization failed');
      expect(JSON.stringify(body)).not.toContain('postgres');
    });
  });

  describe('Exposed / Leftover File Removal & Production Gating', () => {
    it('omits /design-system from sitemap and keeps private routes out of search crawlers', () => {
      delete process.env.NEXT_PUBLIC_APP_URL;
      const entries = sitemap();
      const urls = entries.map((e) => e.url);
      expect(urls.some((u) => u.includes('/design-system'))).toBe(false);
      expect(urls.some((u) => u.includes('localhost:3000'))).toBe(false);

      const robotCfg = robots();
      const disallow = Array.isArray(robotCfg.rules) ? [] : robotCfg.rules.disallow || [];
      expect(disallow).not.toContain('/admin');
      expect(disallow).toContain('/portal/');
      expect(disallow).toContain('/checkout');
    });

    it('calls notFound() on /design-system in NODE_ENV=production and returns 404 from middleware', async () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      expect(() => DesignSystemPage()).toThrow();

      const { updateSession } = await import('@/lib/supabase/middleware');
      const blockedPaths = [
        '/design-system',
        '/.env',
        '/.git/config',
        '/schema.sql',
        '/db/schema.sql',
        '/docs/images-README.md',
        '/package.json',
      ];
      for (const p of blockedPaths) {
        const res = await updateSession(new NextRequest(`https://paytrail.in${p}`));
        expect(res.status).toBe(404);
      }

      // .well-known paths must remain accessible
      const secRes = await updateSession(new NextRequest('https://paytrail.in/.well-known/security.txt'));
      expect(secRes.status).not.toBe(404);
    });

    it('removes duplicate root schema.sql, public/images/README.md, and starter SVGs', () => {
      const rootDir = process.cwd();
      expect(fs.existsSync(path.join(rootDir, 'schema.sql'))).toBe(false);
      expect(fs.existsSync(path.join(rootDir, 'public', 'images', 'README.md'))).toBe(false);
      expect(fs.existsSync(path.join(rootDir, 'docs', 'images-README.md'))).toBe(true);
      for (const svg of ['file.svg', 'globe.svg', 'next.svg', 'vercel.svg', 'window.svg']) {
        expect(fs.existsSync(path.join(rootDir, 'public', svg))).toBe(false);
      }
    });
  });
});
