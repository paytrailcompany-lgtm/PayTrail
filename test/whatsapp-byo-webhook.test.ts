import { describe, it, expect, beforeEach, vi } from 'vitest';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';

const {
  mockRecordProcessedWebhook,
  mockSendSecurityAlert,
  mockRateLimitWebhook,
  mockProviderSendTextMessage,
  dbState,
  supabaseMock,
} = vi.hoisted(() => {
  const dbState = {
    connections: new Map<string, Record<string, unknown>>(),
    connectionSecrets: new Map<string, Record<string, unknown>>(),
    reminderLogs: new Map<string, Record<string, unknown>>(),
    contacts: new Map<string, Record<string, unknown>>(),
    suppressionList: new Map<string, Record<string, unknown>>(),
  };

  const mockRecordProcessedWebhook = vi.fn(async () => ({ isDuplicate: false }));
  const mockSendSecurityAlert = vi.fn(async () => {});
  const mockRateLimitWebhook = vi.fn(async () => ({ success: true, limit: 120, remaining: 119, reset: 60 }));
  const mockProviderSendTextMessage = vi.fn(async () => ({ success: true, messageId: 'wamid.out.1' }));

  const supabaseMock = {
    from: vi.fn((table: string) => {
      if (table === 'whatsapp_connections') {
        return {
          select: () => ({
            eq: (_col: string, val: string) => ({
              maybeSingle: async () => ({
                data: dbState.connections.get(val) || null,
                error: null,
              }),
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
            eq: (_col: string, val: string) => ({
              maybeSingle: async () => ({
                data: dbState.connectionSecrets.get(val) || null,
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === 'whatsapp_reminder_logs') {
        return {
          update: (payload: Record<string, unknown>) => ({
            eq: async (_col: string, metaMsgId: string) => {
              const existing = dbState.reminderLogs.get(metaMsgId);
              if (existing) {
                Object.assign(existing, payload);
              }
              return { error: null };
            },
          }),
        };
      }

      if (table === 'contacts') {
        return {
          update: (payload: Record<string, unknown>) => ({
            eq: (_col1: string, val1: string) => ({
              eq: async (_col2: string, val2: string) => {
                const key = `${val1}_${val2}`;
                const existing = dbState.contacts.get(key);
                if (existing) {
                  Object.assign(existing, payload);
                }
                return { error: null };
              },
            }),
          }),
        };
      }

      if (table === 'global_suppression_list') {
        return {
          upsert: async (row: { identifier_hash: string } & Record<string, unknown>) => {
            dbState.suppressionList.set(row.identifier_hash, row);
            return { error: null };
          },
          delete: () => ({
            eq: async (_col: string, hash: string) => {
              dbState.suppressionList.delete(hash);
              return { error: null };
            },
          }),
        };
      }

      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
      };
    }),
  };

  return {
    mockRecordProcessedWebhook,
    mockSendSecurityAlert,
    mockRateLimitWebhook,
    mockProviderSendTextMessage,
    dbState,
    supabaseMock,
  };
});

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => supabaseMock,
}));

vi.mock('@/lib/security/webhooks', async () => {
  const actual = await vi.importActual<typeof import('@/lib/security/webhooks')>(
    '@/lib/security/webhooks'
  );
  return {
    ...actual,
    recordProcessedWebhook: mockRecordProcessedWebhook,
  };
});

vi.mock('@/lib/security/alerts', () => ({
  sendSecurityAlert: mockSendSecurityAlert,
}));

vi.mock('@/lib/security/ratelimit', () => ({
  rateLimitWebhook: mockRateLimitWebhook,
}));

vi.mock('@/lib/whatsapp/providers', () => ({
  getWhatsAppProvider: () => ({
    providerId: 'meta_cloud_byo',
    sendTextMessage: mockProviderSendTextMessage,
  }),
}));

import { GET, POST } from '@/app/api/webhooks/whatsapp/[connectionId]/route';
import { GET as globalGET } from '@/app/api/webhooks/whatsapp/route';
import { encryptWhatsAppSecret } from '@/lib/security/encryption';

describe('Phase 3: Per-Connection Webhook Route Handler (/api/webhooks/whatsapp/[connectionId])', () => {
  const testConnId = '44444444-4444-4444-4444-444444444444';
  const testUserId = '11111111-1111-1111-1111-111111111111';
  const testVerifyToken = 'test_verify_token_secure_hex_32c';
  const rawAppSecret = '0123456789abcdef0123456789abcdef';
  const rawAccessToken = 'mock_EAABtestingaccesstokenvalid30characterslengthminimum';

  beforeEach(() => {
    vi.clearAllMocks();
    dbState.connections.clear();
    dbState.connectionSecrets.clear();
    dbState.reminderLogs.clear();
    dbState.contacts.clear();
    dbState.suppressionList.clear();

    const encSecret = encryptWhatsAppSecret(rawAppSecret);
    const encToken = encryptWhatsAppSecret(rawAccessToken);

    dbState.connections.set(testConnId, {
      id: testConnId,
      user_id: testUserId,
      status: 'connected',
      phone_number_id: '9988776655',
      waba_id: '1122334455',
      display_phone_number: '+919876543210',
      last_webhook_at: null,
      last_error: null,
    });

    dbState.connectionSecrets.set(testConnId, {
      connection_id: testConnId,
      webhook_verify_token: testVerifyToken,
      encrypted_app_secret: encSecret.encrypted,
      encrypted_access_token: encToken.encrypted,
    });
  });

  describe('1. GET: Handshake Subscription Verification', () => {
    it('returns 200 with hub.challenge when token matches stored verify token', async () => {
      const url = `https://paytrail.online/api/webhooks/whatsapp/${testConnId}?hub.mode=subscribe&hub.verify_token=${testVerifyToken}&hub.challenge=1122334455`;
      const req = new NextRequest(url, { method: 'GET' });

      const res = await GET(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toBe('1122334455');

      const updatedConn = dbState.connections.get(testConnId);
      expect(updatedConn?.last_webhook_at).toBeTruthy();
    });

    it('rejects handshake with 403 Forbidden when verify token does not match', async () => {
      const url = `https://paytrail.online/api/webhooks/whatsapp/${testConnId}?hub.mode=subscribe&hub.verify_token=wrong_token&hub.challenge=1122334455`;
      const req = new NextRequest(url, { method: 'GET' });

      const res = await GET(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(403);
    });

    it('rejects handshake with 403 Forbidden when connection secret does not exist', async () => {
      const unknownId = '99999999-9999-9999-9999-999999999999';
      const url = `https://paytrail.online/api/webhooks/whatsapp/${unknownId}?hub.mode=subscribe&hub.verify_token=${testVerifyToken}&hub.challenge=1122334455`;
      const req = new NextRequest(url, { method: 'GET' });

      const res = await GET(req, { params: Promise.resolve({ connectionId: unknownId }) });

      expect(res.status).toBe(403);
    });

    it('rejects handshake with 400 Bad Request when connectionId is not a valid UUID', async () => {
      const url = `https://paytrail.online/api/webhooks/whatsapp/not-a-uuid?hub.mode=subscribe&hub.verify_token=${testVerifyToken}&hub.challenge=1122334455`;
      const req = new NextRequest(url, { method: 'GET' });

      const res = await GET(req, { params: Promise.resolve({ connectionId: 'not-a-uuid' }) });

      expect(res.status).toBe(400);
    });

    it('rejects handshake with 403 when hub.mode is not subscribe', async () => {
      const url = `https://paytrail.online/api/webhooks/whatsapp/${testConnId}?hub.mode=unsubscribe&hub.verify_token=${testVerifyToken}&hub.challenge=1122334455`;
      const req = new NextRequest(url, { method: 'GET' });

      const res = await GET(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(403);
    });
  });

  describe('2. POST: Signature Verification & Security', () => {
    it('rejects requests with 401 Unauthorized when HMAC-SHA256 signature is invalid', async () => {
      const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
      const req = new NextRequest(`https://paytrail.online/api/webhooks/whatsapp/${testConnId}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': 'sha256=invalid_forged_signature_hex_digest',
        },
        body: payload,
      });

      const res = await POST(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error).toBe('Invalid signature');
      expect(mockSendSecurityAlert).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'WEBHOOK_SIGNATURE_FAILURE',
          source: 'whatsapp_byo_webhook',
        })
      );

      const conn = dbState.connections.get(testConnId);
      expect(conn?.last_error).toBe('Invalid webhook HMAC signature');
    });

    it('rejects with 404 when connection status is disconnected', async () => {
      dbState.connections.set(testConnId, {
        id: testConnId,
        user_id: testUserId,
        status: 'disconnected',
      });

      const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
      const signature =
        'sha256=' + crypto.createHmac('sha256', rawAppSecret).update(payload).digest('hex');

      const req = new NextRequest(`https://paytrail.online/api/webhooks/whatsapp/${testConnId}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        body: payload,
      });

      const res = await POST(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(404);
    });

    it('enforces rate limiting and returns 429 when quota exceeded', async () => {
      mockRateLimitWebhook.mockResolvedValueOnce({
        success: false,
        limit: 120,
        remaining: 0,
        reset: 60,
      });

      const req = new NextRequest(`https://paytrail.online/api/webhooks/whatsapp/${testConnId}`, {
        method: 'POST',
      });

      const res = await POST(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(429);
    });
  });

  describe('3. POST: Delivery Receipts & Status Updates', () => {
    it('updates whatsapp_reminder_logs on delivered and read status receipts', async () => {
      const targetMetaMsgId = 'wamid.HBgLMzkxOTg3NjU0MzIx';
      dbState.reminderLogs.set(targetMetaMsgId, {
        id: 'log-1',
        meta_message_id: targetMetaMsgId,
        status: 'sent',
      });

      const payload = JSON.stringify({
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '1122334455',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  statuses: [
                    {
                      id: targetMetaMsgId,
                      status: 'delivered',
                      timestamp: '1795900000',
                      recipient_id: '919876543210',
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      const signature =
        'sha256=' + crypto.createHmac('sha256', rawAppSecret).update(payload).digest('hex');

      const req = new NextRequest(`https://paytrail.online/api/webhooks/whatsapp/${testConnId}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        body: payload,
      });

      const res = await POST(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(200);
      const updatedLog = dbState.reminderLogs.get(targetMetaMsgId);
      expect(updatedLog?.status).toBe('delivered');
      expect(updatedLog?.delivered_at).toBeTruthy();
    });

    it('records error details when status receipt is failed', async () => {
      const targetMetaMsgId = 'wamid.failed.message.id.123';
      dbState.reminderLogs.set(targetMetaMsgId, {
        id: 'log-2',
        meta_message_id: targetMetaMsgId,
        status: 'sent',
      });

      const payload = JSON.stringify({
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '1122334455',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  statuses: [
                    {
                      id: targetMetaMsgId,
                      status: 'failed',
                      errors: [
                        {
                          code: 131026,
                          title: 'Message Undeliverable',
                          message: 'Receiver is incapable of receiving this message',
                        },
                      ],
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      const signature =
        'sha256=' + crypto.createHmac('sha256', rawAppSecret).update(payload).digest('hex');

      const req = new NextRequest(`https://paytrail.online/api/webhooks/whatsapp/${testConnId}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        body: payload,
      });

      const res = await POST(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(200);
      const updatedLog = dbState.reminderLogs.get(targetMetaMsgId);
      expect(updatedLog?.status).toBe('failed');
      expect(updatedLog?.error_message).toContain('Receiver is incapable of receiving this message');
    });

    it('skips duplicate status receipts via replay protection', async () => {
      mockRecordProcessedWebhook.mockResolvedValueOnce({ isDuplicate: true });

      const targetMetaMsgId = 'wamid.dup.test';
      dbState.reminderLogs.set(targetMetaMsgId, {
        status: 'sent',
      });

      const payload = JSON.stringify({
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '1122334455',
            changes: [
              {
                field: 'messages',
                value: {
                  statuses: [{ id: targetMetaMsgId, status: 'delivered' }],
                },
              },
            ],
          },
        ],
      });

      const signature =
        'sha256=' + crypto.createHmac('sha256', rawAppSecret).update(payload).digest('hex');

      const req = new NextRequest(`https://paytrail.online/api/webhooks/whatsapp/${testConnId}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        body: payload,
      });

      const res = await POST(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(200);
      // Remained 'sent' because duplicate check skipped update
      expect(dbState.reminderLogs.get(targetMetaMsgId)?.status).toBe('sent');
    });
  });

  describe('4. POST: Inbound STOP and START Opt-Out Compliance', () => {
    it('handles STOP keyword: adds to suppression list, marks contact opted-out, and auto-replies', async () => {
      const senderPhone = '+919876543210';
      const contactKey = `${testUserId}_${senderPhone}`;
      dbState.contacts.set(contactKey, {
        user_id: testUserId,
        phone: senderPhone,
        is_opted_out: false,
      });

      const payload = JSON.stringify({
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '1122334455',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  messages: [
                    {
                      from: '919876543210',
                      id: 'wamid.incoming.stop.1',
                      timestamp: '1795900100',
                      type: 'text',
                      text: { body: 'STOP' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      const signature =
        'sha256=' + crypto.createHmac('sha256', rawAppSecret).update(payload).digest('hex');

      const req = new NextRequest(`https://paytrail.online/api/webhooks/whatsapp/${testConnId}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        body: payload,
      });

      const res = await POST(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(200);

      // 1. Suppression list updated
      expect(dbState.suppressionList.size).toBe(1);
      const suppressionEntry = Array.from(dbState.suppressionList.values())[0];
      expect(suppressionEntry.reason).toBe('user_opt_out');
      expect(suppressionEntry.source).toBe('whatsapp_stop');

      // 2. Contact marked as opted out
      const contact = dbState.contacts.get(contactKey);
      expect(contact?.is_opted_out).toBe(true);
      expect(contact?.opt_out_reason).toBe('whatsapp_stop');

      // 3. Auto-reply text sent via creator's own connection
      expect(mockProviderSendTextMessage).toHaveBeenCalledWith(
        {
          phoneNumberId: '9988776655',
          accessToken: rawAccessToken,
        },
        expect.objectContaining({
          to: senderPhone,
          text: expect.stringContaining('unsubscribed from WhatsApp payment reminders'),
        })
      );
    });

    it('handles START keyword: removes from suppression list, marks contact opted-in, and auto-replies', async () => {
      const senderPhone = '+919876543210';
      const contactKey = `${testUserId}_${senderPhone}`;
      dbState.contacts.set(contactKey, {
        user_id: testUserId,
        phone: senderPhone,
        is_opted_out: true,
      });

      const payload = JSON.stringify({
        object: 'whatsapp_business_account',
        entry: [
          {
            id: '1122334455',
            changes: [
              {
                field: 'messages',
                value: {
                  messages: [
                    {
                      from: '919876543210',
                      id: 'wamid.incoming.start.1',
                      timestamp: '1795900200',
                      type: 'text',
                      text: { body: 'START' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      const signature =
        'sha256=' + crypto.createHmac('sha256', rawAppSecret).update(payload).digest('hex');

      const req = new NextRequest(`https://paytrail.online/api/webhooks/whatsapp/${testConnId}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        body: payload,
      });

      const res = await POST(req, { params: Promise.resolve({ connectionId: testConnId }) });

      expect(res.status).toBe(200);

      // Contact opted back in
      const contact = dbState.contacts.get(contactKey);
      expect(contact?.is_opted_out).toBe(false);

      // Auto-reply sent
      expect(mockProviderSendTextMessage).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          to: senderPhone,
          text: expect.stringContaining('re-subscribed'),
        })
      );
    });
  });

  describe('5. Backward Compatibility: Global /api/webhooks/whatsapp route', () => {
    it('preserves existing global webhook functionality for platform environment tokens', async () => {
      process.env.WHATSAPP_VERIFY_TOKEN = 'global_configured_verify_token_123';
      const url = `https://paytrail.online/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=global_configured_verify_token_123&hub.challenge=global_challenge_ack`;
      const req = new NextRequest(url, { method: 'GET' });

      const res = await globalGET(req);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toBe('global_challenge_ack');
    });
  });
});
