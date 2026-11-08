import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  buildWabaTemplateParameters,
  verifyWabaCredentials,
  sendWabaTemplateMessage,
  fetchWabaTemplates,
  subscribeWabaWebhook,
} from './business-client';

describe('Meta WhatsApp Business Cloud API Client', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('buildWabaTemplateParameters', () => {
    it('builds upcoming_payment parameters correctly', () => {
      const params = buildWabaTemplateParameters('upcoming_payment', {
        brandName: 'Nike India',
        milestoneName: 'Reel Posting',
        amountFormatted: '25,000',
        dueDate: '15 Nov 2026',
        invoiceNumber: 'INV-2026-001',
        creatorName: 'Rohan Sharma',
      });

      expect(params).toEqual([
        'Nike India',
        'Reel Posting',
        '25,000',
        '15 Nov 2026',
        'INV-2026-001',
        'Rohan Sharma',
      ]);
    });

    it('builds payment_due_today parameters correctly', () => {
      const params = buildWabaTemplateParameters('payment_due_today', {
        brandName: 'Zomato',
        milestoneName: 'Stories',
        amountFormatted: '10,000',
        invoiceNumber: 'INV-2026-002',
        creatorName: 'Rohan Sharma',
      });

      expect(params).toEqual([
        'Zomato',
        'Stories',
        '10,000',
        'INV-2026-002',
        'Rohan Sharma',
      ]);
    });

    it('builds overdue_payment parameters correctly', () => {
      const params = buildWabaTemplateParameters('overdue_payment', {
        brandName: 'Boat Lifestyle',
        milestoneName: 'Final Settlement',
        amountFormatted: '50,000',
        dueDate: '01 Nov 2026',
        creatorName: 'Rohan Sharma',
      });

      expect(params).toEqual([
        'Boat Lifestyle',
        'Final Settlement',
        '50,000',
        '01 Nov 2026',
        'Rohan Sharma',
      ]);
    });
  });

  describe('verifyWabaCredentials', () => {
    it('returns verified details when Meta API succeeds', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          verified_name: 'PayTrail Media',
          display_phone_number: '+91 98765 43210',
          quality_rating: 'GREEN',
          code_verification_status: 'VERIFIED',
        }),
      } as unknown as Response);

      const res = await verifyWabaCredentials({
        phoneNumberId: '1029384756',
        accessToken: 'EAAG_VALID_TOKEN',
      });

      expect(res.success).toBe(true);
      expect(res.data?.verifiedName).toBe('PayTrail Media');
      expect(res.data?.qualityRating).toBe('GREEN');
      expect(res.data?.codeVerificationStatus).toBe('VERIFIED');
    });

    it('returns error when Meta API returns an error response', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          error: {
            message: 'Invalid OAuth access token - Cannot parse access token',
            type: 'OAuthException',
            code: 190,
          },
        }),
      } as unknown as Response);

      const res = await verifyWabaCredentials({
        phoneNumberId: '1029384756',
        accessToken: 'INVALID_TOKEN',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Invalid OAuth access token');
    });
  });

  describe('sendWabaTemplateMessage', () => {
    it('dispatches template message to recipient via Meta Graph API', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          messaging_product: 'whatsapp',
          contacts: [{ input: '919876543210', wa_id: '919876543210' }],
          messages: [{ id: 'wamid.HBgMOTExOTg3NjU0MzIxMBUCABEYEjdFRjUy...' }],
        }),
      } as unknown as Response);

      const res = await sendWabaTemplateMessage({
        phoneNumberId: '1029384756',
        accessToken: 'VALID_ACCESS_TOKEN',
        to: '+91 98765-43210',
        templateName: 'upcoming_payment',
        bodyParameters: ['Brand', 'Reel', '10000', '10 Nov', 'INV-1', 'Creator'],
      });

      expect(res.success).toBe(true);
      expect(res.messageId).toContain('wamid.');
    });

    it('handles Meta rate-limiting or template rejection errors', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          error: {
            message: 'Template does not exist or has not been approved',
            code: 132001,
          },
        }),
      } as unknown as Response);

      const res = await sendWabaTemplateMessage({
        phoneNumberId: '1029384756',
        accessToken: 'VALID_ACCESS_TOKEN',
        to: '+919876543210',
        templateName: 'unapproved_template',
        bodyParameters: [],
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Template does not exist');
      expect(res.errorCode).toBe(132001);
    });
  });

  describe('fetchWabaTemplates', () => {
    it('fetches registered templates from Meta', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: '123456',
              name: 'upcoming_payment',
              status: 'APPROVED',
              category: 'UTILITY',
              language: 'en',
            },
          ],
        }),
      } as unknown as Response);

      const res = await fetchWabaTemplates({
        wabaId: 'waba_123',
        accessToken: 'VALID_TOKEN',
      });

      expect(res.success).toBe(true);
      expect(res.templates?.length).toBe(1);
      expect(res.templates?.[0].status).toBe('APPROVED');
    });
  });

  describe('subscribeWabaWebhook', () => {
    it('successfully subscribes WABA webhook apps', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true }),
      } as unknown as Response);

      const res = await subscribeWabaWebhook({
        wabaId: 'waba_123',
        accessToken: 'VALID_TOKEN',
      });

      expect(res.success).toBe(true);
    });
  });
});
