import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { hashIpForAudit } from '@/lib/dpdp/hashing';
import {
  buildAdminAlertEmailHtml,
  checkAlertSummarization,
  resetAlertSummaryStore,
  sendAdminSecurityAlert,
  type AdminAlertPayload,
} from './admin-alerts';

// Mock Resend
const mockSendEmail = vi.fn().mockResolvedValue({ data: { id: 'msg_resend_mock_123' }, error: null });
vi.mock('resend', () => {
  return {
    Resend: class {
      emails = {
        send: (...args: unknown[]) => mockSendEmail(...args),
      };
    },
  };
});

// Mock WhatsApp Text Sender
const mockSendWhatsApp = vi.fn().mockResolvedValue({ success: true, messageId: 'wa_mock_msg_456' });
vi.mock('@/lib/whatsapp/client', () => ({
  sendWhatsAppTextMessage: (...args: unknown[]) => mockSendWhatsApp(...args),
}));

// Mock Supabase Service Client
const mockInsertBlockedAttempt = vi.fn().mockResolvedValue({ error: null });
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === 'admin_blocked_attempts') {
        return {
          insert: (...args: unknown[]) => mockInsertBlockedAttempt(...args),
        };
      }
      return {};
    }),
  })),
}));

describe('Admin Security Alerts & Summarization Engine', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetAlertSummaryStore();
    process.env.OWNER_EMAIL = 'owner@paytrail.in';
    process.env.RESEND_API_KEY = 're_test_live_key';
    process.env.OWNER_WHATSAPP_PHONE = '+919876543210';
    mockSendEmail.mockClear();
    mockSendWhatsApp.mockClear();
    mockInsertBlockedAttempt.mockClear();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  describe('1. HTML Email Formatting & Data Scrubbing', () => {
    it('formats high-contrast alert email with correct severity and fields', () => {
      const payload: AdminAlertPayload = {
        type: 'ADMIN_LOGIN_SUCCESS',
        severity: 'HIGH',
        title: 'Successful Owner Admin Login (AAL2)',
        ip: '203.0.113.42',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        details: {
          pan: 'ABCDE1234F',
          method: 'totp',
        },
      };

      const result = buildAdminAlertEmailHtml(payload);

      expect(result.subject).toContain('⚠️ [HIGH]');
      expect(result.subject).toContain('Successful Owner Admin Login (AAL2)');
      expect(result.html).toContain('203.0.113.42');
      expect(result.html).toContain('Mozilla&#x2F;5.0');

      // Sensitive PAN must be scrubbed
      expect(result.html).not.toContain('ABCDE1234F');
      expect(result.html).toContain('ABCDE****F');
    });

    it('HTML-escapes attacker-controlled User-Agent, title, targetUser, reason, and details in alert emails', () => {
      const payload: AdminAlertPayload = {
        type: 'ADMIN_UNAUTHORIZED_ACCESS',
        severity: 'CRITICAL',
        title: 'Probe <script>alert(1)</script>\r\nBcc: evil@attacker.tld',
        ip: '198.51.100.77" onclick="alert(1)',
        userAgent: '<img src=x onerror=alert("xss")>',
        targetUser: '<b>Attacker</b>',
        reason: '"onfocus="alert(1)" <svg onload=alert(1)>',
        details: {
          path: '/admin?x=<script>bad()</script>',
        },
      };

      const result = buildAdminAlertEmailHtml(payload);

      expect(result.subject).not.toContain('\r');
      expect(result.subject).not.toContain('\n');
      expect(result.html).not.toContain('<script>');
      expect(result.html).not.toContain('<img src=x');
      expect(result.html).not.toContain('<svg ');
      expect(result.html).toContain('&lt;img src&#x3D;x onerror&#x3D;alert(&quot;xss&quot;)&gt;');
      expect(result.html).toContain('&lt;script&gt;bad()&lt;&#x2F;script&gt;');
    });

    it('includes aggregated activity banner when summaryCount > 1', () => {
      const payload: AdminAlertPayload = {
        type: 'ADMIN_UNAUTHORIZED_ACCESS',
        severity: 'HIGH',
        title: 'Unauthorized Request to Admin Area',
        ip: '198.51.100.99',
      };

      const result = buildAdminAlertEmailHtml(payload, 5);

      expect(result.subject).toContain('(5 events)');
      expect(result.html).toContain('Aggregated Activity: <strong>5 occurrences</strong>');
    });
  });

  describe('2. Anti-Spam Sliding Window Summarization', () => {
    it('dispatches the 1st event immediately, suppresses 2-4, and triggers rollup on 5th', () => {
      const alertKey = 'ADMIN_UNAUTHORIZED_ACCESS:198.51.100.1';

      // 1st attempt: dispatch
      const r1 = checkAlertSummarization(alertKey);
      expect(r1.shouldDispatch).toBe(true);
      expect(r1.count).toBe(1);

      // 2nd, 3rd, 4th attempts: suppressed
      const r2 = checkAlertSummarization(alertKey);
      expect(r2.shouldDispatch).toBe(false);
      expect(r2.count).toBe(2);

      const r3 = checkAlertSummarization(alertKey);
      expect(r3.shouldDispatch).toBe(false);
      expect(r3.count).toBe(3);

      const r4 = checkAlertSummarization(alertKey);
      expect(r4.shouldDispatch).toBe(false);
      expect(r4.count).toBe(4);

      // 5th attempt: rollup dispatch triggered
      const r5 = checkAlertSummarization(alertKey);
      expect(r5.shouldDispatch).toBe(true);
      expect(r5.count).toBe(5);
    });
  });

  describe('3. Multi-Channel Dispatch (Email & WhatsApp)', () => {
    it('dispatches to both Email (Resend) and WhatsApp when both channels are configured', async () => {
      const payload: AdminAlertPayload = {
        type: 'ADMIN_LOGIN_SUCCESS',
        severity: 'MEDIUM',
        title: 'Owner Session Activated',
        ip: '198.51.100.1',
      };

      const result = await sendAdminSecurityAlert(payload);

      expect(result.emailSent).toBe(true);
      expect(result.whatsAppSent).toBe(true);
      expect(result.summarized).toBe(false);

      expect(mockSendEmail).toHaveBeenCalledTimes(1);
      expect(mockSendWhatsApp).toHaveBeenCalledTimes(1);
    });

    it('persists blocked scan attempts to admin_blocked_attempts ledger', async () => {
      const payload: AdminAlertPayload = {
        type: 'ADMIN_UNAUTHORIZED_ACCESS',
        severity: 'HIGH',
        title: 'Blocked Scanner',
        ip: '198.51.100.77',
        details: { path: '/admin/hidden' },
      };

      await sendAdminSecurityAlert(payload);

      expect(mockInsertBlockedAttempt).toHaveBeenCalledWith(
        expect.objectContaining({
          ip_address: hashIpForAudit('198.51.100.77'),
          path: '/admin/hidden',
        })
      );
    });

    it('suppresses repeated alerts within the throttle window', async () => {
      const payload: AdminAlertPayload = {
        type: 'ADMIN_UNAUTHORIZED_ACCESS',
        severity: 'HIGH',
        title: 'Scanner',
        ip: '198.51.100.88',
      };

      // 1st alert: sent
      const res1 = await sendAdminSecurityAlert(payload);
      expect(res1.emailSent).toBe(true);

      // 2nd alert from same IP: suppressed
      const res2 = await sendAdminSecurityAlert(payload);
      expect(res2.summarized).toBe(true);
      expect(res2.emailSent).toBe(false);
    });
  });
});
