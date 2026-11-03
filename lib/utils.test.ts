import { describe, it, expect } from 'vitest';
import { paiseToRupees, rupeesToPaise, formatINR, formatDate, sanitizeText, amountInWordsINR } from './utils';
import { PAN_REGEX, GSTIN_REGEX, UPI_REGEX, IFSC_REGEX } from './validations/profile';

describe('Financial Money Utilities', () => {
  it('converts integer paise to rupees correctly', () => {
    expect(paiseToRupees(100)).toBe(1);
    expect(paiseToRupees(12500000)).toBe(125000);
    expect(paiseToRupees(99)).toBe(0.99);
    expect(paiseToRupees(0)).toBe(0);
  });

  it('converts rupees to integer paise without floating point issues', () => {
    expect(rupeesToPaise(125000)).toBe(12500000);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise(0)).toBe(0);
  });

  it('formats amounts in Indian numbering system (₹1,25,000)', () => {
    const formatted = formatINR(12500000);
    // Depending on system spaces/non-breaking spaces, check for digits and currency
    expect(formatted).toContain('1,25,000');
    expect(formatted).toContain('₹');

    const formattedSmall = formatINR(50000); // ₹500
    expect(formattedSmall).toContain('500');
  });

  it('formats dates into DD MMM YYYY', () => {
    const date = new Date('2026-11-03T10:00:00Z');
    const formatted = formatDate(date, 'Asia/Kolkata');
    expect(formatted).toBe('03 Nov 2026');
  });

  it('sanitizes text properly', () => {
    const malicious = '<script>alert("xss")</script>&"test"';
    const clean = sanitizeText(malicious);
    expect(clean).not.toContain('<script>');
    expect(clean).toContain('&lt;script&gt;');
  });

  it('converts paise to Indian currency words', () => {
    expect(amountInWordsINR(12500000)).toBe('INR One Lakh Twenty Five Thousand Only');
    expect(amountInWordsINR(5000000)).toBe('INR Fifty Thousand Only');
    expect(amountInWordsINR(11800000)).toBe('INR One Lakh Eighteen Thousand Only');
    expect(amountInWordsINR(0)).toBe('INR Zero Only');
  });
});

describe('Tax & Banking Validation Regexes', () => {
  it('validates Indian PAN correctly', () => {
    expect(PAN_REGEX.test('ABCDE1234F')).toBe(true);
    expect(PAN_REGEX.test('AAAPA1234B')).toBe(true);
    expect(PAN_REGEX.test('abcde1234f')).toBe(false); // must be uppercase
    expect(PAN_REGEX.test('12345ABCDE')).toBe(false);
    expect(PAN_REGEX.test('ABCD12345F')).toBe(false);
    expect(PAN_REGEX.test('ABCDE1234')).toBe(false);
  });

  it('validates GSTIN correctly', () => {
    expect(GSTIN_REGEX.test('29ABCDE1234F1Z5')).toBe(true);
    expect(GSTIN_REGEX.test('07AAAAA0000A1Z5')).toBe(true);
    expect(GSTIN_REGEX.test('INVALID_GSTIN')).toBe(false);
  });

  it('validates UPI ID format', () => {
    expect(UPI_REGEX.test('creator@okhdfcbank')).toBe(true);
    expect(UPI_REGEX.test('9876543210@paytm')).toBe(true);
    expect(UPI_REGEX.test('user.name@axis')).toBe(true);
    expect(UPI_REGEX.test('invalid_upi')).toBe(false);
  });

  it('validates IFSC Code format', () => {
    expect(IFSC_REGEX.test('HDFC0001234')).toBe(true);
    expect(IFSC_REGEX.test('SBIN0000456')).toBe(true);
    expect(IFSC_REGEX.test('hdfc0001234')).toBe(false);
    expect(IFSC_REGEX.test('HDFC1001234')).toBe(false); // 5th char must be 0
  });
});

