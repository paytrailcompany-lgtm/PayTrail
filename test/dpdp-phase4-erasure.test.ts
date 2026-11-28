import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  DPDP_RETENTION_SCHEDULE,
  calculateRetentionCutoff,
} from '@/lib/dpdp/retention_config';
import {
  generateDeletionCertificate,
  verifyDeletionCertificate,
  formatDeletionCertificateText,
} from '@/lib/dpdp/deletion-certificate';
import { redactSensitiveData, maskBankAccount, maskPAN } from '@/lib/logger';
import { scrubSentryEvent } from '@/lib/security/sentry-scrubber';
import type { ErrorEvent } from '@sentry/nextjs';

describe('DPDP Phase 4: Data Retention Schedule Configuration', () => {
  it('defines all required statutory retention categories with rationales and legal references', () => {
    const requiredKeys = [
      'ACCOUNT_DELETION_GRACE_PERIOD',
      'STATUTORY_TAX_INVOICES',
      'UNLINKED_BRAND_CONTACTS',
      'WHATSAPP_DEAL_SESSIONS',
      'EXTERNAL_DATA_REQUESTS',
      'CONTACT_INQUIRIES',
      'SECURITY_AUDIT_LOGS',
    ];

    for (const key of requiredKeys) {
      const item = DPDP_RETENTION_SCHEDULE[key];
      expect(item).toBeDefined();
      expect(item.statutoryRationale).toBeTruthy();
      expect(item.legalReference).toBeTruthy();
      expect(typeof item.isConfirmedByCounsel).toBe('boolean');
      expect(['hard_delete', 'anonymize', 'selective_archive']).toContain(item.actionOnExpiry);
    }
  });

  it('calculates accurate past cutoff timestamps for days and years', () => {
    const graceCutoff = calculateRetentionCutoff('ACCOUNT_DELETION_GRACE_PERIOD');
    const now = new Date();
    const diffDays = Math.round((now.getTime() - graceCutoff.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays).toBe(14);

    const taxCutoff = calculateRetentionCutoff('STATUTORY_TAX_INVOICES');
    const diffYears = now.getUTCFullYear() - taxCutoff.getUTCFullYear();
    expect(diffYears).toBe(8);

    const waCutoff = calculateRetentionCutoff('WHATSAPP_DEAL_SESSIONS');
    const waDiffDays = Math.round((now.getTime() - waCutoff.getTime()) / (1000 * 60 * 60 * 24));
    expect(waDiffDays).toBe(7);
  });
});

describe('DPDP Phase 4: Cryptographically Signed Deletion Certificates', () => {
  const userId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
  const requestedAt = '2026-11-14T10:00:00.000Z';

  it('generates a valid, signed deletion certificate with unique ID and anonymized user hash', () => {
    const cert = generateDeletionCertificate({
      userId,
      requestedAt,
      hasArchivedInvoices: true,
    });

    expect(cert.certificateId).toMatch(/^DEL-\d{8}-[A-F0-9]{6}$/);
    expect(cert.anonymizedUserHash).toHaveLength(64);
    expect(cert.anonymizedUserHash).not.toBe(userId);
    expect(cert.erasedCategories.length).toBeGreaterThanOrEqual(5);
    expect(cert.retainedStatutoryCategories.length).toBe(1);
    expect(cert.retainedStatutoryCategories[0]).toContain('Income Tax Act Sec 44AA');
    expect(cert.signature).toHaveLength(64);

    // Verify valid signature
    expect(verifyDeletionCertificate(cert)).toBe(true);
  });

  it('rejects tampered deletion certificates', () => {
    const cert = generateDeletionCertificate({
      userId,
      requestedAt,
      hasArchivedInvoices: false,
    });

    // Tamper with anonymized user hash
    const tamperedCert = {
      ...cert,
      anonymizedUserHash: 'tampered_user_hash_1234567890abcdef1234567890abcdef1234567890abcdef',
    };

    expect(verifyDeletionCertificate(tamperedCert)).toBe(false);

    // Tamper with certificate ID
    const tamperedIdCert = {
      ...cert,
      certificateId: 'DEL-20261128-FAKE99',
    };
    expect(verifyDeletionCertificate(tamperedIdCert)).toBe(false);
  });

  it('formats deletion certificate into human-readable text document', () => {
    const cert = generateDeletionCertificate({
      userId,
      requestedAt,
      hasArchivedInvoices: true,
    });

    const text = formatDeletionCertificateText(cert);
    expect(text).toContain('PAYTRAIL STATUTORY DELETION CERTIFICATE');
    expect(text).toContain(cert.certificateId);
    expect(text).toContain(cert.anonymizedUserHash);
    expect(text).toContain('ERASED PERSONAL DATA CATEGORIES');
    expect(text).toContain('RETAINED STATUTORY CATEGORIES');
    expect(text).toContain(cert.signature);
  });
});

describe('DPDP Phase 4: Telemetry & Observability Redaction', () => {
  it('redacts sensitive brand contact fields from logged objects', () => {
    const logData = {
      event: 'brand_contact_created',
      contact_name: 'Priya Mehta',
      contact_email: 'priya@brand.com',
      contact_phone: '+919876543210',
      brand_id: 'b-123',
    };

    const redacted = redactSensitiveData(logData) as typeof logData;
    expect(redacted.contact_name).toBe('[REDACTED_SECRET]');
    expect(redacted.contact_email).toBe('[REDACTED_SECRET]');
    expect(redacted.contact_phone).toBe('[REDACTED_SECRET]');
    expect(redacted.brand_id).toBe('b-123');
  });

  it('redacts financial identifiers including PAN and GSTIN in strings', () => {
    const str = 'User PAN ABCDE1234F with GSTIN 27ABCDE1234F1Z5';
    const redacted = redactSensitiveData(str) as string;

    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).toContain('ABCDE****F');
    expect(redacted).not.toContain('27ABCDE1234F1Z5');
  });

  it('scrubs PII and auth coordinates from Sentry error events', () => {
    const mockEvent = {
      message: 'Failed to process deal for user priya@brand.com with PAN ABCDE1234F',
      user: {
        id: 'usr_real_id',
        email: 'creator@studio.com',
        username: 'creator_jane',
        ip_address: '103.21.244.0',
      },
      request: {
        url: 'https://paytrail.online/brands/contacts?email=test%40brand.com&token=secret123',
        headers: {
          authorization: 'Bearer secret_auth_token_xyz',
          'user-agent': 'Mozilla/5.0',
        },
        cookies: {
          session: 'session_cookie_secret',
        },
      },
    } as unknown as ErrorEvent;

    const scrubbed = scrubSentryEvent(mockEvent);
    expect(scrubbed).not.toBeNull();
    if (!scrubbed) return;

    // User IP, email, username dropped; only anonymous ID kept
    expect(scrubbed.user?.email).toBeUndefined();
    expect(scrubbed.user?.username).toBeUndefined();
    expect(scrubbed.user?.ip_address).toBeUndefined();
    expect(scrubbed.user?.id).toBe('usr_real_id');

    // Query parameters redacted
    expect(scrubbed.request?.url).toContain('email=%5BREDACTED%5D');
    expect(scrubbed.request?.url).toContain('token=%5BREDACTED%5D');

    // Headers & cookies redacted
    expect(scrubbed.request?.headers?.authorization).toBe('[REDACTED_HEADER]');
    expect(scrubbed.request?.cookies?.session).toBe('[REDACTED_COOKIE]');

    // Message redacted
    expect(scrubbed.message).toContain('ABCDE****F');
  });
});
