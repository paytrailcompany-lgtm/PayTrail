import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  saveConnectionSchema,
  checkTokenSchema,
  testSendSchema,
  replaceCredentialsSchema,
} from '@/lib/validations/whatsapp-byo';
import {
  RECOMMENDED_TEMPLATES,
  buildTemplateParameters,
  mapOffsetDaysToReminderStep,
  formatTemplateForManualCopy,
} from '@/lib/whatsapp/templates';
import { MetaCloudByoProvider } from '@/lib/whatsapp/providers/meta-cloud-byo';
import { getWhatsAppProvider } from '@/lib/whatsapp/providers';
import { GRAPH_BASE_URL, GRAPH_API_VERSION } from '@/lib/whatsapp/types';

describe('BYO-WABA Phase 2: Server Logic, Templates & Provider Verification', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    global.fetch = originalFetch;
    process.env.ENCRYPTION_KEY = Buffer.alloc(32, 1).toString('hex');
  });

  describe('1. Zod Input Validations & Strict Formats', () => {
    it('validates saveConnectionSchema with valid numeric IDs and tokens', () => {
      const valid = saveConnectionSchema.safeParse({
        phoneNumberId: '10987654321',
        wabaId: '20987654321',
        appId: '30987654321',
        appSecret: '0123456789abcdef0123456789abcdef',
        accessToken: 'EAAGNO4XZC5QIBO_mock_access_token_min_30_characters_long_payload',
        consentNoticeVersion: '2026.1',
      });

      expect(valid.success).toBe(true);
    });

    it('rejects non-numeric Phone Number ID or WABA ID in saveConnectionSchema', () => {
      const invalidPhone = saveConnectionSchema.safeParse({
        phoneNumberId: 'abc12345xyz',
        wabaId: '20987654321',
        accessToken: 'EAAGNO4XZC5QIBO_mock_access_token_min_30_characters_long_payload',
      });
      expect(invalidPhone.success).toBe(false);

      const invalidWaba = saveConnectionSchema.safeParse({
        phoneNumberId: '10987654321',
        wabaId: 'waba_id_with_letters',
        accessToken: 'EAAGNO4XZC5QIBO_mock_access_token_min_30_characters_long_payload',
      });
      expect(invalidWaba.success).toBe(false);
    });

    it('validates checkTokenSchema requires min 30 chars token and 16 chars secret', () => {
      const valid = checkTokenSchema.safeParse({
        accessToken: 'EAAGNO4XZC5QIBO_mock_access_token_min_30_characters_long_payload',
        appId: '12345678901',
        appSecret: 'secret_16_characters_min',
      });
      expect(valid.success).toBe(true);

      const shortSecret = checkTokenSchema.safeParse({
        accessToken: 'EAAGNO4XZC5QIBO_mock_access_token_min_30_characters_long_payload',
        appId: '12345678901',
        appSecret: 'short_secret',
      });
      expect(shortSecret.success).toBe(false);
    });

    it('validates testSendSchema requires valid E.164 phone format', () => {
      const valid = testSendSchema.safeParse({
        recipientPhone: '+919876543210',
      });
      expect(valid.success).toBe(true);

      const invalid = testSendSchema.safeParse({
        recipientPhone: 'not-a-phone',
      });
      expect(invalid.success).toBe(false);
    });
  });

  describe('2. Recommended Templates & Parameter Mapping', () => {
    it('defines exactly 5 utility templates with non-promotional wording and STOP opt-out', () => {
      const steps = Object.keys(RECOMMENDED_TEMPLATES);
      expect(steps).toEqual([
        'upcoming_due',
        'due_today',
        'overdue_first',
        'overdue_second',
        'payment_received',
      ]);

      // Every template must be category UTILITY and contain opt-out text
      for (const def of Object.values(RECOMMENDED_TEMPLATES)) {
        expect(def.category).toBe('UTILITY');
        expect(def.bodyText).toContain('Reply STOP to opt out of reminders.');
      }
    });

    it('builds parameters accurately for upcoming_due', () => {
      const params = buildTemplateParameters('upcoming_due', {
        brandName: 'Brand X',
        milestoneName: 'Reel 1',
        amountFormatted: '25,000',
        dueDate: '15 Dec 2026',
        invoiceNumber: 'INV-101',
        creatorName: 'Aarav',
      });

      expect(params).toEqual([
        'Brand X',
        'Reel 1',
        '25,000',
        '15 Dec 2026',
        'INV-101',
        'Aarav',
      ]);
    });

    it('builds parameters accurately for payment_received', () => {
      const params = buildTemplateParameters('payment_received', {
        brandName: 'Brand Y',
        amountFormatted: '50,000',
        milestoneName: 'Full Deliverables',
        invoiceNumber: 'INV-102',
        receiptReference: 'REC-998877',
        creatorName: 'Aarav',
      });

      expect(params).toEqual([
        'Brand Y',
        '50,000',
        'Full Deliverables',
        'INV-102',
        'REC-998877',
        'Aarav',
      ]);
    });

    it('maps offset days to corresponding reminder step', () => {
      expect(mapOffsetDaysToReminderStep(-3)).toBe('upcoming_due');
      expect(mapOffsetDaysToReminderStep(0)).toBe('due_today');
      expect(mapOffsetDaysToReminderStep(3)).toBe('overdue_first');
      expect(mapOffsetDaysToReminderStep(7)).toBe('overdue_first');
      expect(mapOffsetDaysToReminderStep(14)).toBe('overdue_second');
    });

    it('formats template for manual copy into WhatsApp Manager', () => {
      const copy = formatTemplateForManualCopy('due_today');
      expect(copy.name).toBe('pt_rem_due_today');
      expect(copy.category).toBe('UTILITY');
      expect(copy.language).toBe('en_US');
      expect(copy.body).toContain('is due today');
      expect(copy.body).toContain('Reply STOP to opt out of reminders.');
    });
  });

  describe('3. MetaCloudByoProvider & SSRF Isolation', () => {
    it('uses configured Graph API version v22.0', () => {
      expect(GRAPH_API_VERSION).toBe('v22.0');
      expect(GRAPH_BASE_URL).toBe('https://graph.facebook.com/v22.0');
    });

    it('returns singleton instance from getWhatsAppProvider()', () => {
      const p1 = getWhatsAppProvider('meta_cloud_byo');
      const p2 = getWhatsAppProvider();
      expect(p1).toBe(p2);
      expect(p1.providerId).toBe('meta_cloud_byo');
    });

    it('rejects SSRF attacks attempting non-numeric Phone Number IDs', async () => {
      const provider = new MetaCloudByoProvider();
      const res = await provider.verifyCredentials({
        phoneNumberId: '169.254.169.254/latest/meta-data',
        accessToken: 'fake_token',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Invalid Phone Number ID format');
    });

    it('calls Meta Phone Number ID endpoint with strictly whitelisted host', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          verified_name: 'Super Studio',
          display_phone_number: '+91 98765 43210',
          quality_rating: 'GREEN',
          code_verification_status: 'VERIFIED',
        }),
      });
      global.fetch = mockFetch;

      const provider = new MetaCloudByoProvider();
      const res = await provider.verifyCredentials({
        phoneNumberId: '10987654321',
        accessToken: 'valid_meta_token',
      });

      expect(res.success).toBe(true);
      expect(res.displayPhoneNumber).toBe('+91 98765 43210');
      expect(res.verifiedName).toBe('Super Studio');
      expect(res.qualityRating).toBe('GREEN');

      const calledUrl = mockFetch.mock.calls[0][0];
      expect(calledUrl).toBe(
        'https://graph.facebook.com/v22.0/10987654321?fields=verified_name,display_phone_number,quality_rating,code_verification_status'
      );
    });

    it('inspectToken flags permanent system user token when expires_at === 0', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: {
            app_id: '12345678901',
            type: 'SYSTEM_USER',
            expires_at: 0, // 0 = permanent
            is_valid: true,
            scopes: ['whatsapp_business_messaging', 'whatsapp_business_management'],
          },
        }),
      });

      const provider = new MetaCloudByoProvider();
      const inspection = await provider.inspectToken({
        accessToken: 'system_user_token_abc',
        appId: '12345678901',
        appSecret: 'secret_16_chars_val',
      });

      expect(inspection.isValid).toBe(true);
      expect(inspection.isPermanent).toBe(true);
      expect(inspection.hasRequiredMessagingScope).toBe(true);
      expect(inspection.hasRequiredManagementScope).toBe(true);
      expect(inspection.warning).toBeUndefined();
    });

    it('inspectToken warns when token is temporary and expiring soon', async () => {
      const inFourHours = Math.floor(Date.now() / 1000) + 4 * 3600;
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: {
            app_id: '12345678901',
            type: 'USER',
            expires_at: inFourHours,
            is_valid: true,
            scopes: ['whatsapp_business_messaging', 'whatsapp_business_management'],
          },
        }),
      });

      const provider = new MetaCloudByoProvider();
      const inspection = await provider.inspectToken({
        accessToken: 'temporary_user_token_abc',
        appId: '12345678901',
        appSecret: 'secret_16_chars_val',
      });

      expect(inspection.isValid).toBe(true);
      expect(inspection.isPermanent).toBe(false);
      expect(inspection.warning).toContain('expires in ~4 hours');
      expect(inspection.warning).toContain('Permanent System User Token');
    });

    it('sendTemplate formats Meta request body correctly and sanitizes inputs', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          messages: [{ id: 'wamid.HBgLMmockMessageId123==' }],
        }),
      });
      global.fetch = mockFetch;

      const provider = new MetaCloudByoProvider();
      const res = await provider.sendTemplate(
        {
          phoneNumberId: '10987654321',
          accessToken: 'test_token',
        },
        {
          to: '+91 98765-43210',
          templateName: 'pt_rem_due_today',
          languageCode: 'en_US',
          bodyParameters: ['Brand\r\nPartner', 'Milestone 1', '10,000', 'INV-1', 'Aarav'],
        }
      );

      expect(res.success).toBe(true);
      expect(res.messageId).toBe('wamid.HBgLMmockMessageId123==');

      const bodySent = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(bodySent.to).toBe('919876543210'); // Normalized digits
      expect(bodySent.template.name).toBe('pt_rem_due_today');
      // Sanitizer strips CRLF from parameters
      expect(bodySent.template.components[0].parameters[0].text).not.toContain('\r\n');
    });
  });
});
