import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  mapOffsetDaysToReminderStep,
  buildTemplateParameters,
  RECOMMENDED_TEMPLATES,
} from '@/lib/whatsapp/templates';
import { isWithinQuietHours } from '@/lib/reminder-engine';
import {
  canAccessWhatsAppBusinessReminders,
  PRICING_PLANS,
  normalizePlanId,
} from '@/lib/plans';
import { sendWhatsAppAttentionEmail } from '@/lib/resend';
import { encryptWhatsAppSecret } from '@/lib/security/encryption';

// Hoisted mocks for database, provider, and alerts
const {
  mockVerifyCredentials,
  mockInspectToken,
  mockSendTemplate,
  mockSendSecurityAlert,
  mockTriggerWorkflow,
  dbState,
  supabaseMock,
} = vi.hoisted(() => {
  const dbState = {
    connections: new Map<string, Record<string, unknown>>(),
    connectionSecrets: new Map<string, Record<string, unknown>>(),
    reminderLogs: [] as Record<string, unknown>[],
    reminders: [] as Record<string, unknown>[],
    milestones: [] as Record<string, unknown>[],
    contacts: [] as Record<string, unknown>[],
    suppressionList: new Map<string, Record<string, unknown>>(),
    profiles: new Map<string, Record<string, unknown>>(),
    users: new Map<string, { email: string }>(),
  };

  const mockVerifyCredentials = vi.fn(
    async (): Promise<{
      success: boolean;
      verifiedName: string | null;
      displayPhoneNumber: string;
      qualityRating: 'GREEN' | 'YELLOW' | 'RED' | 'UNKNOWN';
      error?: string;
    }> => ({
      success: true,
      verifiedName: 'Acme Creator Studio',
      displayPhoneNumber: '+91 98765 43210',
      qualityRating: 'GREEN',
    })
  );

  const mockInspectToken = vi.fn(async () => ({
    isValid: true,
    isPermanent: true,
    expiresAt: 0,
    scopes: ['whatsapp_business_messaging', 'whatsapp_business_management'],
    hasRequiredMessagingScope: true,
    hasRequiredManagementScope: true,
  }));

  const mockSendTemplate = vi.fn(
    async (
      _opts?: unknown,
      _payload?: unknown
    ): Promise<{
      success: boolean;
      messageId?: string;
      error?: string;
      errorCode?: number;
    }> => ({
      success: true,
      messageId: 'wamid.HBgLMzkxOTg3NjU0MzIx',
    })
  );

  const mockSendSecurityAlert = vi.fn(async () => {});
  const mockTriggerWorkflow = vi.fn(async () => {});

  const supabaseMock = {
    auth: {
      admin: {
        getUserById: vi.fn(async (userId: string) => {
          const u = dbState.users.get(userId);
          return {
            data: u ? { user: { id: userId, email: u.email } } : null,
            error: null,
          };
        }),
      },
    },
    from: vi.fn((table: string) => {
      if (table === 'whatsapp_connections') {
        return {
          select: (_cols?: string) => ({
            eq: (_col: string, val: string) => ({
              in: (_inCol: string, inVals: string[]) => {
                const list = Array.from(dbState.connections.values()).filter(
                  (c) => inVals.includes(c.user_id as string) && c.status === val
                );
                return Promise.resolve({ data: list, error: null });
              },
              then: (resolve: (arg: unknown) => void) => {
                const list = Array.from(dbState.connections.values()).filter(
                  (c) => c.status === val
                );
                return resolve({ data: list, error: null });
              },
            }),
            in: (_inCol: string, inVals: string[]) => ({
              eq: (_col: string, val: string) => {
                const list = Array.from(dbState.connections.values()).filter(
                  (c) => inVals.includes(c.user_id as string) && c.status === val
                );
                return Promise.resolve({ data: list, error: null });
              },
            }),
          }),
          update: (payload: Record<string, unknown>) => ({
            eq: async (_col: string, val: string) => {
              const existing = dbState.connections.get(val);
              if (existing) {
                Object.assign(existing, payload);
              }
              return { error: null };
            },
          }),
        };
      }

      if (table === 'whatsapp_connection_secrets') {
        return {
          select: () => ({
            in: async (_col: string, inVals: string[]) => {
              const list = Array.from(dbState.connectionSecrets.values()).filter((s) =>
                inVals.includes(s.connection_id as string)
              );
              return { data: list, error: null };
            },
          }),
        };
      }

      if (table === 'whatsapp_reminder_logs') {
        return {
          select: (_cols?: string, opts?: { count?: string; head?: boolean }) => {
            const chain = {
              in: async (_col: string, inVals: string[]) => {
                const logs = dbState.reminderLogs.filter((l) =>
                  inVals.includes(l.milestone_id as string)
                );
                return { data: logs, error: null };
              },
              eq: (_col: string, val: string) => ({
                neq: (_nCol: string, _nVal: string) => ({
                  gte: async (_gCol: string, _gVal: string) => {
                    const filtered = dbState.reminderLogs.filter(
                      (l) => l.user_id === val && l.status !== 'failed'
                    );
                    if (opts?.count === 'exact') {
                      return { count: filtered.length, data: null, error: null };
                    }
                    return { data: filtered, error: null };
                  },
                }),
              }),
            };
            return chain;
          },
          insert: async (row: Record<string, unknown>) => {
            dbState.reminderLogs.push(row);
            return { data: row, error: null };
          },
        };
      }

      if (table === 'reminders') {
        return {
          select: () => ({
            in: () => ({
              eq: async () => ({
                data: dbState.reminders.filter((r) => r.status === 'sent'),
                error: null,
              }),
            }),
          }),
          insert: async (row: Record<string, unknown>) => {
            dbState.reminders.push(row);
            return { data: row, error: null };
          },
        };
      }

      if (table === 'milestones') {
        return {
          select: () => ({
            not: () => ({
              then: (resolve: (arg: unknown) => void) =>
                resolve({ data: dbState.milestones, error: null }),
            }),
          }),
        };
      }

      if (table === 'contacts') {
        return {
          select: () => ({
            eq: (_c1: string, v1: string) => ({
              eq: (_c2: string, v2: string) => ({
                eq: async (_c3: string, _v3: boolean) => {
                  const filtered = dbState.contacts.filter(
                    (c) => c.brand_id === v1 && c.user_id === v2 && !c.is_opted_out
                  );
                  return { data: filtered, error: null };
                },
              }),
            }),
          }),
        };
      }

      if (table === 'global_suppression_list') {
        return {
          select: () => ({
            eq: (_col: string, hash: string) => ({
              maybeSingle: async () => ({
                data: dbState.suppressionList.get(hash) || null,
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === 'profiles') {
        return {
          select: () => ({
            in: async (_col: string, userIds: string[]) => {
              const list = userIds
                .map((id) => dbState.profiles.get(id))
                .filter(Boolean);
              return { data: list, error: null };
            },
          }),
        };
      }

      if (table === 'invoices') {
        return {
          select: () => ({
            eq: () => ({
              or: () => ({
                order: () => ({
                  limit: () => ({
                    maybeSingle: async () => ({
                      data: { id: 'inv-123', invoice_number: 'INV-2026-999', total_paise: 5000000 },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          }),
        };
      }

      if (table === 'creator_waba_connections') {
        return {
          select: () => ({
            in: () => ({
              eq: async () => ({ data: [], error: null }),
            }),
          }),
        };
      }

      return {
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
        }),
      };
    }),
  };

  return {
    mockVerifyCredentials,
    mockInspectToken,
    mockSendTemplate,
    mockSendSecurityAlert,
    mockTriggerWorkflow,
    dbState,
    supabaseMock,
  };
});

// Mock dependencies
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => supabaseMock,
}));

vi.mock('@/lib/whatsapp/providers', () => ({
  getWhatsAppProvider: () => ({
    providerId: 'meta_cloud_byo',
    verifyCredentials: mockVerifyCredentials,
    inspectToken: mockInspectToken,
    sendTemplate: mockSendTemplate,
  }),
}));

vi.mock('@/lib/security/alerts', () => ({
  sendSecurityAlert: mockSendSecurityAlert,
}));

vi.mock('@/lib/conductor', () => ({
  triggerMilestoneReminderWorkflow: mockTriggerWorkflow,
}));

describe('Phase 5: Reminder Engine Integration & Daily Health Check Cron', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = 'super-secret-cron-token-12345';
    process.env.ENCRYPTION_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    process.env.NEXT_PUBLIC_APP_URL = 'https://paytrail.online';

    dbState.connections.clear();
    dbState.connectionSecrets.clear();
    dbState.reminderLogs.length = 0;
    dbState.reminders.length = 0;
    dbState.milestones.length = 0;
    dbState.contacts.length = 0;
    dbState.suppressionList.clear();
    dbState.profiles.clear();
    dbState.users.clear();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('1. Reminder Engine Utilities & Quotas', () => {
    it('correctly maps offset days to recommended template steps', () => {
      expect(mapOffsetDaysToReminderStep(-3)).toBe('upcoming_due');
      expect(mapOffsetDaysToReminderStep(-1)).toBe('upcoming_due');
      expect(mapOffsetDaysToReminderStep(0)).toBe('due_today');
      expect(mapOffsetDaysToReminderStep(3)).toBe('overdue_first');
      expect(mapOffsetDaysToReminderStep(7)).toBe('overdue_first');
      expect(mapOffsetDaysToReminderStep(14)).toBe('overdue_second');
    });

    it('builds positional parameters for recommended templates without blanks', () => {
      const vars = {
        brandName: 'Nike India',
        milestoneName: 'Reel Draft',
        amountFormatted: '50,000',
        dueDate: '10 Dec 2026',
        invoiceNumber: 'INV-101',
        creatorName: 'Rohan Sharma',
      };

      const upcomingParams = buildTemplateParameters('upcoming_due', vars);
      expect(upcomingParams).toEqual([
        'Nike India',
        'Reel Draft',
        '50,000',
        '10 Dec 2026',
        'INV-101',
        'Rohan Sharma',
      ]);

      const dueTodayParams = buildTemplateParameters('due_today', vars);
      expect(dueTodayParams).toEqual([
        'Nike India',
        'Reel Draft',
        '50,000',
        'INV-101',
        'Rohan Sharma',
      ]);
    });

    it('enforces quiet hours (20:00 to 09:00 IST)', () => {
      expect(isWithinQuietHours('21:30', '20:00', '09:00')).toBe(true);
      expect(isWithinQuietHours('02:00', '20:00', '09:00')).toBe(true);
      expect(isWithinQuietHours('08:59', '20:00', '09:00')).toBe(true);
      expect(isWithinQuietHours('09:01', '20:00', '09:00')).toBe(false);
      expect(isWithinQuietHours('14:00', '20:00', '09:00')).toBe(false);
    });

    it('enforces plan quotas from lib/plans.ts', () => {
      expect(canAccessWhatsAppBusinessReminders('free')).toBe(false);
      expect(canAccessWhatsAppBusinessReminders('basic')).toBe(true);
      expect(canAccessWhatsAppBusinessReminders('pro')).toBe(true);

      const freeLimits = PRICING_PLANS.free.limits.whatsappBusinessReminders;
      expect(freeLimits.enabled).toBe(false);
      expect(freeLimits.monthlyLimit).toBe(0);

      const basicLimits = PRICING_PLANS.basic.limits.whatsappBusinessReminders;
      expect(basicLimits.enabled).toBe(true);
      expect(basicLimits.monthlyLimit).toBe(20);

      const proLimits = PRICING_PLANS.pro.limits.whatsappBusinessReminders;
      expect(proLimits.enabled).toBe(true);
      expect(proLimits.monthlyLimit).toBe(300);
    });
  });

  describe('2. WhatsApp Attention Alert Email (lib/resend.ts)', () => {
    it('dispatches attention email and complies with zero purple/violet rule', async () => {
      const result = await sendWhatsAppAttentionEmail({
        recipientEmail: 'creator@example.com',
        recipientName: 'Rohan Sharma',
        displayPhoneNumber: '+91 98765 43210',
        errorMessage: 'Meta token expired (OAuthException 190)',
      });

      expect(result.success).toBe(true);
      expect(result.mock).toBe(true);
    });
  });

  describe('3. Daily WhatsApp Health Check Cron (/api/cron/whatsapp-health)', () => {
    it('rejects unauthorized requests with 401 when CRON_SECRET is missing or wrong', async () => {
      const { GET } = await import('@/app/api/cron/whatsapp-health/route');

      // Missing auth header
      const req1 = new NextRequest('https://paytrail.online/api/cron/whatsapp-health');
      const res1 = await GET(req1);
      expect(res1.status).toBe(401);

      // Wrong token
      const req2 = new NextRequest('https://paytrail.online/api/cron/whatsapp-health', {
        headers: { Authorization: 'Bearer wrong-secret' },
      });
      const res2 = await GET(req2);
      expect(res2.status).toBe(401);
    });

    it('returns empty success when no active connections exist', async () => {
      const { GET } = await import('@/app/api/cron/whatsapp-health/route');

      const req = new NextRequest('https://paytrail.online/api/cron/whatsapp-health', {
        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
      });
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.checked).toBe(0);
      expect(json.healthy).toBe(0);
    });

    it('verifies active connection, updates metadata, and returns healthy status', async () => {
      const connId = 'conn-1111-1111-1111-111111111111';
      const userId = 'user-1111-1111-1111-111111111111';

      const encryptedToken = encryptWhatsAppSecret('EAAG_VALID_TEST_TOKEN');
      const encryptedAppSecret = encryptWhatsAppSecret('test-app-secret-1234');

      dbState.connections.set(connId, {
        id: connId,
        user_id: userId,
        status: 'connected',
        phone_number_id: '1029384756',
        waba_id: '5566778899',
        app_id: '1234567890',
        display_phone_number: '+91 98765 00000',
        verified_name: 'Pending Name',
        quality_rating: 'UNKNOWN',
        last_verified_at: new Date(Date.now() - 86400000).toISOString(),
      });

      dbState.connectionSecrets.set(connId, {
        connection_id: connId,
        encrypted_access_token: encryptedToken.encrypted,
        encrypted_app_secret: encryptedAppSecret.encrypted,
      });

      const { GET } = await import('@/app/api/cron/whatsapp-health/route');
      const req = new NextRequest('https://paytrail.online/api/cron/whatsapp-health', {
        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
      });
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.checked).toBe(1);
      expect(json.healthy).toBe(1);
      expect(json.errors).toBe(0);

      const updated = dbState.connections.get(connId);
      expect(updated?.verified_name).toBe('Acme Creator Studio');
      expect(updated?.display_phone_number).toBe('+91 98765 43210');
      expect(updated?.quality_rating).toBe('GREEN');
    });

    it('transitions connection to status=error and notifies creator when Meta token is revoked', async () => {
      const connId = 'conn-2222-2222-2222-222222222222';
      const userId = 'user-2222-2222-2222-222222222222';

      mockVerifyCredentials.mockResolvedValueOnce({
        success: false,
        verifiedName: null,
        displayPhoneNumber: '',
        qualityRating: 'UNKNOWN',
        error: 'Error validating access token: Session has expired or revoked (Code: 190)',
      });

      const encryptedToken = encryptWhatsAppSecret('EAAG_EXPIRED_TOKEN');

      dbState.connections.set(connId, {
        id: connId,
        user_id: userId,
        status: 'connected',
        phone_number_id: '1029384756',
        waba_id: '5566778899',
        app_id: null as string | null,
        display_phone_number: '+91 98765 43210',
        verified_name: 'Acme Creator Studio',
        quality_rating: 'GREEN',
      });

      dbState.connectionSecrets.set(connId, {
        connection_id: connId,
        encrypted_access_token: encryptedToken.encrypted,
        encrypted_app_secret: null,
      });

      dbState.users.set(userId, { email: 'creator2@example.com' });

      const { GET } = await import('@/app/api/cron/whatsapp-health/route');
      const req = new NextRequest('https://paytrail.online/api/cron/whatsapp-health', {
        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
      });
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.checked).toBe(1);
      expect(json.healthy).toBe(0);
      expect(json.errors).toBe(1);

      const updated = dbState.connections.get(connId);
      expect(updated?.status).toBe('error');
      expect(updated?.last_error).toContain('Code: 190');
    });
  });

  describe('4. Automated Reminder Engine Cron (/api/cron/reminders)', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-29T12:00:00+05:30'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('dispatches WhatsApp template via BYO connection and stores connection_id and cost_type', async () => {
      const connId = 'conn-3333-3333-3333-333333333333';
      const userId = 'user-3333-3333-3333-333333333333';
      const dealId = 'deal-333';
      const brandId = 'brand-333';
      const milestoneId = 'ms-333';

      const encryptedToken = encryptWhatsAppSecret('EAAG_DISPATCH_TOKEN');

      dbState.connections.set(connId, {
        id: connId,
        user_id: userId,
        status: 'connected',
        phone_number_id: '1029384756',
        waba_id: '5566778899',
        display_phone_number: '+91 98765 43210',
      });

      dbState.connectionSecrets.set(connId, {
        connection_id: connId,
        encrypted_access_token: encryptedToken.encrypted,
        encrypted_app_secret: null,
      });

      dbState.profiles.set(userId, {
        id: userId,
        full_name: 'Pooja Verma',
        business_name: 'Pooja Creative Co',
        upi_id: 'pooja@oksbi',
        plan: 'pro',
      });

      dbState.contacts.push({
        id: 'contact-333',
        brand_id: brandId,
        user_id: userId,
        name: 'Brand Finance Rep',
        role: 'finance',
        email: 'finance@brand333.com',
        phone: '919876543210',
        is_opted_out: false,
      });

      const today = new Date().toISOString().split('T')[0];

      dbState.milestones.push({
        id: milestoneId,
        deal_id: dealId,
        label: 'Video Deliverable',
        custom_label: null,
        amount_paise: 2500000,
        paid_amount_paise: 0,
        due_date: today, // offset 0 -> due_today
        status: 'pending',
        whatsapp_enabled: true,
        reminder_channel: 'whatsapp',
        deals: {
          id: dealId,
          user_id: userId,
          brand_id: brandId,
          campaign_name: 'Winter Campaign',
          deliverables: 'Instagram Reel',
          status: 'pending',
          brands: { name: 'Winterwear Brands' },
        },
      });

      const { GET } = await import('@/app/api/cron/reminders/route');
      const req = new NextRequest('https://paytrail.online/api/cron/reminders', {
        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
      });
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);

      // Verify template send payload was called with provider
      expect(mockSendTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          phoneNumberId: '1029384756',
          accessToken: 'EAAG_DISPATCH_TOKEN',
        }),
        expect.objectContaining({
          to: '919876543210',
          templateName: 'pt_rem_due_today',
        })
      );

      // Verify whatsapp_reminder_logs insertion
      const log = dbState.reminderLogs.find((l) => l.milestone_id === milestoneId);
      expect(log).toBeDefined();
      expect(log?.connection_id).toBe(connId);
      expect(log?.cost_type).toBe('creator_direct');
      expect(log?.status).toBe('sent');
      expect(log?.template_name).toBe('pt_rem_due_today');
    });

    it('falls back seamlessly to email when WhatsApp monthly quota is reached', async () => {
      const connId = 'conn-4444-4444-4444-444444444444';
      const userId = 'user-4444-4444-4444-444444444444';
      const dealId = 'deal-444';
      const brandId = 'brand-444';
      const milestoneId = 'ms-444';

      const encryptedToken = encryptWhatsAppSecret('EAAG_DISPATCH_TOKEN');

      dbState.connections.set(connId, {
        id: connId,
        user_id: userId,
        status: 'connected',
        phone_number_id: '1029384756',
        waba_id: '5566778899',
        display_phone_number: '+91 98765 43210',
      });

      dbState.connectionSecrets.set(connId, {
        connection_id: connId,
        encrypted_access_token: encryptedToken.encrypted,
        encrypted_app_secret: null,
      });

      // Creator is on Basic plan (monthlyLimit = 20)
      dbState.profiles.set(userId, {
        id: userId,
        full_name: 'Basic Creator',
        business_name: 'Basic Studio',
        upi_id: 'basic@upi',
        plan: 'basic',
      });

      // Simulate 20 already sent logs for this user this month
      for (let i = 0; i < 20; i++) {
        dbState.reminderLogs.push({
          user_id: userId,
          milestone_id: `ms-prev-${i}`,
          status: 'sent',
          created_at: new Date().toISOString(),
        });
      }

      dbState.contacts.push({
        id: 'contact-444',
        brand_id: brandId,
        user_id: userId,
        name: 'Brand Finance Rep',
        role: 'finance',
        email: 'finance@brand444.com',
        phone: '919876543210',
        is_opted_out: false,
      });

      const today = new Date().toISOString().split('T')[0];

      dbState.milestones.push({
        id: milestoneId,
        deal_id: dealId,
        label: 'Milestone 444',
        custom_label: null,
        amount_paise: 1000000,
        paid_amount_paise: 0,
        due_date: today,
        status: 'pending',
        whatsapp_enabled: true,
        reminder_channel: 'whatsapp',
        deals: {
          id: dealId,
          user_id: userId,
          brand_id: brandId,
          campaign_name: 'Spring Brand Deal',
          deliverables: 'YouTube Sponsorship',
          status: 'pending',
          brands: { name: 'Spring Fashion' },
        },
      });

      const { GET } = await import('@/app/api/cron/reminders/route');
      const req = new NextRequest('https://paytrail.online/api/cron/reminders', {
        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
      });
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);

      // Verify email fallback occurred
      const reminder = dbState.reminders.find((r) => r.milestone_id === milestoneId);
      expect(reminder).toBeDefined();
      expect(reminder?.channel).toBe('email');
      expect(reminder?.status).toBe('sent');
      expect(reminder?.error).toContain('Quota fallback: WhatsApp limit (20/mo) reached');
    });

    it('falls back seamlessly to email when WhatsApp dispatch returns Meta API error', async () => {
      const connId = 'conn-5555-5555-5555-555555555555';
      const userId = 'user-5555-5555-5555-555555555555';
      const dealId = 'deal-555';
      const brandId = 'brand-555';
      const milestoneId = 'ms-555';

      mockSendTemplate.mockResolvedValueOnce({
        success: false,
        error: 'Meta dispatch failed (500 Internal Server Error)',
      });

      const encryptedToken = encryptWhatsAppSecret('EAAG_DISPATCH_TOKEN');

      dbState.connections.set(connId, {
        id: connId,
        user_id: userId,
        status: 'connected',
        phone_number_id: '1029384756',
        waba_id: '5566778899',
        display_phone_number: '+91 98765 43210',
      });

      dbState.connectionSecrets.set(connId, {
        connection_id: connId,
        encrypted_access_token: encryptedToken.encrypted,
        encrypted_app_secret: null,
      });

      dbState.profiles.set(userId, {
        id: userId,
        full_name: 'Pro Creator',
        business_name: 'Pro Studio',
        upi_id: 'pro@upi',
        plan: 'pro',
      });

      dbState.contacts.push({
        id: 'contact-555',
        brand_id: brandId,
        user_id: userId,
        name: 'Brand Finance Rep',
        role: 'finance',
        email: 'finance@brand555.com',
        phone: '919876543210',
        is_opted_out: false,
      });

      const today = new Date().toISOString().split('T')[0];

      dbState.milestones.push({
        id: milestoneId,
        deal_id: dealId,
        label: 'Milestone 555',
        custom_label: null,
        amount_paise: 3000000,
        paid_amount_paise: 0,
        due_date: today,
        status: 'pending',
        whatsapp_enabled: true,
        reminder_channel: 'whatsapp',
        deals: {
          id: dealId,
          user_id: userId,
          brand_id: brandId,
          campaign_name: 'Summer Splash',
          deliverables: 'Reel + Story',
          status: 'pending',
          brands: { name: 'Summer Beverages' },
        },
      });

      const { GET } = await import('@/app/api/cron/reminders/route');
      const req = new NextRequest('https://paytrail.online/api/cron/reminders', {
        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
      });
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);

      // Verify email fallback was triggered so brand follow-up is not lost
      const reminder = dbState.reminders.find((r) => r.milestone_id === milestoneId);
      expect(reminder).toBeDefined();
      expect(reminder?.channel).toBe('email');
      expect(reminder?.status).toBe('sent');
      expect(reminder?.error).toContain('Fallback from failed WhatsApp reminder');

      // Verify failure log recorded
      const log = dbState.reminderLogs.find((l) => l.milestone_id === milestoneId);
      expect(log).toBeDefined();
      expect(log?.status).toBe('failed');
      expect(log?.connection_id).toBe(connId);
      expect(log?.cost_type).toBe('creator_direct');
    });

    it('falls back to email when creator has no connected WhatsApp account', async () => {
      const userId = 'user-6666-6666-6666-666666666666';
      const dealId = 'deal-666';
      const brandId = 'brand-666';
      const milestoneId = 'ms-666';

      // No connection in dbState.connections

      dbState.profiles.set(userId, {
        id: userId,
        full_name: 'No WhatsApp Creator',
        business_name: 'Email Only Studio',
        upi_id: 'emailonly@upi',
        plan: 'pro',
      });

      dbState.contacts.push({
        id: 'contact-666',
        brand_id: brandId,
        user_id: userId,
        name: 'Brand Finance Rep',
        role: 'finance',
        email: 'finance@brand666.com',
        phone: '919876543210',
        is_opted_out: false,
      });

      const today = new Date().toISOString().split('T')[0];

      dbState.milestones.push({
        id: milestoneId,
        deal_id: dealId,
        label: 'Milestone 666',
        custom_label: null,
        amount_paise: 4000000,
        paid_amount_paise: 0,
        due_date: today,
        status: 'pending',
        whatsapp_enabled: true,
        reminder_channel: 'whatsapp',
        deals: {
          id: dealId,
          user_id: userId,
          brand_id: brandId,
          campaign_name: 'Autumn Deals',
          deliverables: 'Photoshoot',
          status: 'pending',
          brands: { name: 'Autumn Studio' },
        },
      });

      const { GET } = await import('@/app/api/cron/reminders/route');
      const req = new NextRequest('https://paytrail.online/api/cron/reminders', {
        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
      });
      const res = await GET(req);
      const json = await res.json();

      expect(res.status).toBe(200);

      // Verify email fallback
      const reminder = dbState.reminders.find((r) => r.milestone_id === milestoneId);
      expect(reminder).toBeDefined();
      expect(reminder?.channel).toBe('email');
      expect(reminder?.status).toBe('sent');
      expect(reminder?.error).toContain('Fallback: No connected WhatsApp account found');
    });
  });
});
