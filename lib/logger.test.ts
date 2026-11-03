import { describe, it, expect } from 'vitest';
import { redactSensitiveData, maskBankAccount, maskPAN } from './logger';

describe('Logger Redaction Utility', () => {
  it('masks Indian PAN numbers correctly', () => {
    expect(maskPAN('ABCDE1234F')).toBe('ABCDE****F');
    expect(maskPAN('XYZPU9876Q')).toBe('XYZPU****Q');
  });

  it('masks bank account numbers leaving only last 4 digits', () => {
    expect(maskBankAccount('50100123456789')).toBe('••••••••6789');
    expect(maskBankAccount('1234')).toBe('••••••••1234');
    expect(maskBankAccount('12')).toBe('••••');
  });

  it('redacts PAN, bank account and Bearer tokens in plain text strings', () => {
    const text = 'User PAN ABCDE1234F with bank account 50100123456789 and Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9';
    const redacted = redactSensitiveData(text) as string;

    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).toContain('ABCDE****F');
    expect(redacted).not.toContain('50100123456789');
    expect(redacted).toContain('••••••••6789');
    expect(redacted).toContain('Bearer [REDACTED_TOKEN]');
  });

  it('redacts sensitive fields in nested objects', () => {
    const payload = {
      user: {
        id: 'usr_123',
        pan: 'ABCDE1234F',
        bank_details: {
          account_number: '50100123456789',
          ifsc: 'HDFC0001234',
        },
      },
      apiKey: 'secret_live_9876543210',
    };

    const redacted = redactSensitiveData(payload) as typeof payload;

    expect(redacted.user.pan).toBe('ABCDE****F');
    expect(redacted.user.bank_details.account_number).toBe('••••••••6789');
    expect(redacted.apiKey).toBe('[REDACTED_SECRET]');
    expect(redacted.user.id).toBe('usr_123');
  });

  it('redacts sensitive fields in arrays of objects', () => {
    const list = [
      { pan: 'ABCDE1234F', label: 'Primary' },
      { pan: 'XYZPU9876Q', label: 'Secondary' },
    ];

    const redacted = redactSensitiveData(list) as typeof list;

    expect(redacted[0].pan).toBe('ABCDE****F');
    expect(redacted[1].pan).toBe('XYZPU****Q');
  });
});

