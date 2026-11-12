import { describe, it, expect } from 'vitest';
import {
  normalizeE164Phone,
  computePhoneNumberHash,
  generateVerificationCode,
  hashVerificationCode,
  maskPhoneNumber,
  buildVerificationWhatsAppUrl,
  generateVerificationQrDataUrl,
} from './verification';

describe('WhatsApp Verification Helpers (Step 2)', () => {
  describe('normalizeE164Phone', () => {
    it('normalizes 10-digit Indian numbers to E.164 (+91 prefix)', () => {
      expect(normalizeE164Phone('9876543210')).toBe('+919876543210');
      expect(normalizeE164Phone('98765 43210')).toBe('+919876543210');
      expect(normalizeE164Phone('98765-43210')).toBe('+919876543210');
    });

    it('strips leading zero from domestic Indian numbers', () => {
      expect(normalizeE164Phone('09876543210')).toBe('+919876543210');
    });

    it('preserves existing country codes and strips formatting', () => {
      expect(normalizeE164Phone('+91 98765 43210')).toBe('+919876543210');
      expect(normalizeE164Phone('+1 (415) 555-2671')).toBe('+14155552671');
      expect(normalizeE164Phone('+44 20 7946 0958')).toBe('+442079460958');
    });

    it('returns empty string for null, undefined, or invalid inputs', () => {
      expect(normalizeE164Phone('')).toBe('');
      expect(normalizeE164Phone('abc')).toBe('');
    });
  });

  describe('computePhoneNumberHash', () => {
    it('computes deterministic keyed HMAC-SHA256 hex hash', () => {
      const hash1 = computePhoneNumberHash('+919876543210');
      const hash2 = computePhoneNumberHash('9876543210');
      expect(hash1).toHaveLength(64);
      expect(hash1).toBe(hash2); // Normalized identically
    });

    it('produces distinct hashes for different numbers', () => {
      const hashA = computePhoneNumberHash('+919876543210');
      const hashB = computePhoneNumberHash('+919876543211');
      expect(hashA).not.toBe(hashB);
    });

    it('throws when ENCRYPTION_KEY is missing instead of using a static fallback salt', () => {
      const prevKey = process.env.ENCRYPTION_KEY;
      try {
        delete process.env.ENCRYPTION_KEY;
        expect(() => computePhoneNumberHash('+919876543210')).toThrow(/ENCRYPTION_KEY/);
      } finally {
        if (prevKey !== undefined) process.env.ENCRYPTION_KEY = prevKey;
      }
    });
  });

  describe('generateVerificationCode', () => {
    it('generates 6-character code by default', () => {
      const code = generateVerificationCode();
      expect(code).toHaveLength(6);
    });

    it('contains only safe characters and excludes look-alikes (0, O, 1, I, L, 8, B)', () => {
      const disallowed = ['0', 'O', '1', 'I', 'L', '8', 'B'];
      for (let i = 0; i < 50; i++) {
        const code = generateVerificationCode(8);
        for (const char of disallowed) {
          expect(code).not.toContain(char);
        }
      }
    });

    it('generates distinct codes sequentially', () => {
      const c1 = generateVerificationCode();
      const c2 = generateVerificationCode();
      expect(c1).not.toBe(c2);
    });
  });

  describe('hashVerificationCode', () => {
    it('hashes verification code using SHA-256 in a case-insensitive manner', () => {
      const hashUpper = hashVerificationCode('C4K92P');
      const hashLower = hashVerificationCode('c4k92p');
      const hashSpaced = hashVerificationCode('  C4K92P ');
      expect(hashUpper).toHaveLength(64);
      expect(hashUpper).toBe(hashLower);
      expect(hashUpper).toBe(hashSpaced);
    });
  });

  describe('maskPhoneNumber', () => {
    it('masks Indian numbers appropriately', () => {
      expect(maskPhoneNumber('+919876543210')).toBe('+91 98••• ••210');
      expect(maskPhoneNumber('919876543210')).toBe('+91 98••• ••210');
    });

    it('handles short or empty numbers gracefully', () => {
      expect(maskPhoneNumber('')).toBe('');
      expect(maskPhoneNumber(null)).toBe('');
      expect(maskPhoneNumber('12345')).toBe('12345');
    });
  });

  describe('buildVerificationWhatsAppUrl', () => {
    it('constructs correct wa.me URL with pre-filled VERIFY message', () => {
      const url = buildVerificationWhatsAppUrl('C4K92P');
      expect(url).toContain('https://wa.me/');
      expect(url).toContain('text=VERIFY%20C4K92P');
    });
  });

  describe('generateVerificationQrDataUrl', () => {
    it('generates a valid data:image/png URI', async () => {
      const qr = await generateVerificationQrDataUrl('https://wa.me/919876543210?text=VERIFY%20TEST');
      expect(qr).toMatch(/^data:image\/png;base64,/);
    });
  });
});
