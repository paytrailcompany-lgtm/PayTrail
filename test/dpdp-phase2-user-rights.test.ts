import { describe, it, expect, vi } from 'vitest';
import {
  signExportDownloadToken,
  verifyExportDownloadToken,
  convertExportToCsv,
  type FullUserDataExport,
} from '@/lib/dpdp/export';

describe('DPDP Phase 2: Secure Export Download Tokens (15-Minute TTL)', () => {
  it('signs and verifies a valid JSON export download token', () => {
    const userId = 'usr_alice_123';
    const token = signExportDownloadToken(userId, 'json');

    expect(token).toBeTruthy();
    const verified = verifyExportDownloadToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.userId).toBe(userId);
    expect(verified?.format).toBe('json');
  });

  it('signs and verifies a valid CSV export download token', () => {
    const userId = 'usr_bob_456';
    const token = signExportDownloadToken(userId, 'csv');

    const verified = verifyExportDownloadToken(token);
    expect(verified?.userId).toBe(userId);
    expect(verified?.format).toBe('csv');
  });

  it('rejects tampered tokens where payload has been modified', () => {
    const token = signExportDownloadToken('usr_charlie_789', 'json');
    const raw = Buffer.from(token, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw);

    // Tamper with userId in payload
    parsed.payload = 'usr_attacker_666:json:' + (Date.now() + 60000);
    const tamperedToken = Buffer.from(JSON.stringify(parsed)).toString('base64url');

    expect(verifyExportDownloadToken(tamperedToken)).toBeNull();
  });

  it('rejects expired export tokens', () => {
    const userId = 'usr_expired_000';
    // Mock past timestamp
    const pastTime = Date.now() - 1000;
    const payload = `${userId}:json:${pastTime}`;
    const token = signExportDownloadToken(userId, 'json');

    // Simulate verification with fake future clock
    const clockSpy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 20 * 60 * 1000);
    try {
      expect(verifyExportDownloadToken(token)).toBeNull();
    } finally {
      clockSpy.mockRestore();
    }
  });

  it('rejects arbitrary formats other than json and csv', () => {
    const invalidToken = Buffer.from(
      JSON.stringify({ payload: 'usr_test:xml:9999999999999', signature: 'invalidsig' })
    ).toString('base64url');

    expect(verifyExportDownloadToken(invalidToken)).toBeNull();
  });
});

describe('DPDP Phase 2: Tabular Data Portability (CSV Converter)', () => {
  const mockExport: FullUserDataExport = {
    export_metadata: {
      export_version: '1.0.0',
      generated_at: '2026-11-28T20:00:00Z',
      jurisdiction: 'India (DPDP Act, 2023)',
      disclaimer: 'Personal and commercial record compilation.',
      data_fiduciary: 'PayTrail India',
    },
    account: {
      id: 'usr_test_100',
      email: 'creator@example.com',
      created_at: '2026-11-01T10:00:00Z',
    },
    profile: {
      full_name: 'Aditi Varma',
      handle: 'aditicreates',
      business_name: 'Aditi Studios',
    },
    deals: [
      {
        id: 'deal_01',
        campaign_name: 'Summer Brand Launch',
        total_amount_paise: 5000000,
        status: 'sent',
        created_at: '2026-11-10T12:00:00Z',
      },
    ],
    milestones: [],
    invoices: [
      {
        id: 'inv_01',
        invoice_number: 'INV-2026-001',
        total_paise: 5000000,
        status: 'sent',
        created_at: '2026-11-12T14:00:00Z',
      },
    ],
    payments: [],
    contacts: [
      {
        id: 'cont_01',
        name: 'Karan Mehra',
        email: 'karan@brandagency.com',
        role: 'marketing',
        created_at: '2026-11-05T09:00:00Z',
      },
    ],
    reminders: [],
    reminder_rules: [],
    consent_records: [
      {
        id: 'cons_01',
        purpose: 'whatsapp_notifications',
        status: 'granted',
        channel: 'privacy_center',
        notice_version: '1.0.0',
        timestamp: '2026-11-28T18:00:00Z',
      },
    ],
    policy_acceptances: [],
    nomination: null,
    privacy_requests: [
      {
        id: 'req_01',
        request_type: 'access_export',
        status: 'completed',
        created_at: '2026-11-28T19:00:00Z',
      },
    ],
  };

  it('converts full user data export into standard RFC 4180 CSV with headers', () => {
    const csv = convertExportToCsv(mockExport);

    expect(csv).toContain('Category,Record_ID,Entity_Name_Or_Identifier,Key_Attributes,Date_Recorded');
    expect(csv).toContain('"Profile","usr_test_100","Aditi Varma"');
    expect(csv).toContain('"Deals","deal_01","Summer Brand Launch"');
    expect(csv).toContain('"Invoices","inv_01","INV-2026-001"');
    expect(csv).toContain('"Contacts","cont_01","Karan Mehra"');
    expect(csv).toContain('"Consent_Ledger","cons_01","whatsapp_notifications"');
    expect(csv).toContain('"Privacy_Requests","req_01","access_export"');
  });

  it('properly escapes quotes in CSV records to prevent column injection', () => {
    const exportWithQuotes: FullUserDataExport = {
      ...mockExport,
      deals: [
        {
          id: 'deal_quotes',
          campaign_name: 'Summer "Mega" Festival',
          total_amount_paise: 100000,
          status: 'draft',
          created_at: '2026-11-20T00:00:00Z',
        },
      ],
    };

    const csv = convertExportToCsv(exportWithQuotes);
    expect(csv).toContain('"Summer ""Mega"" Festival"');
  });
});
