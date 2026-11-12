import crypto from 'node:crypto';
import { describe, it, expect } from 'vitest';
import {
  encrypt,
  decrypt,
  isEncrypted,
  encryptPan,
  decryptPan,
  encryptGstin,
  decryptGstin,
  encryptBankDetails,
  decryptBankDetails,
  safeDecrypt,
  safeDecryptPan,
  safeDecryptGstin,
  safeDecryptBankDetails,
  registerRevokedKeyFingerprintForTest,
} from './encryption';

describe('Fintech AES-256-GCM Encryption Module', () => {
  it('encrypts and decrypts strings correctly', () => {
    const secret = 'ABCDE1234F';
    const ciphertext = encrypt(secret);

    expect(ciphertext).toMatch(/^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
    expect(ciphertext).not.toContain(secret);
    expect(isEncrypted(ciphertext)).toBe(true);

    const decrypted = decrypt(ciphertext);
    expect(decrypted).toBe(secret);
  });

  it('produces different ciphertexts for identical inputs due to random IV', () => {
    const text = '50100123456789';
    const cipher1 = encrypt(text);
    const cipher2 = encrypt(text);

    expect(cipher1).not.toBe(cipher2);
    expect(decrypt(cipher1)).toBe(text);
    expect(decrypt(cipher2)).toBe(text);
  });

  it('detects tampering and throws an error on invalid auth tag or ciphertext', () => {
    const text = 'Confidential Bank Info';
    const cipher = encrypt(text);

    // Tamper with ciphertext by modifying the last byte
    const tampered = cipher.slice(0, -1) + (cipher.endsWith('0') ? '1' : '0');

    expect(() => decrypt(tampered)).toThrow(/Decryption failed/);
  });

  it('handles legacy unencrypted plaintext without failing (backwards compatible)', () => {
    const legacyPlaintext = 'LEGACY_UNENCRYPTED_VALUE';
    expect(isEncrypted(legacyPlaintext)).toBe(false);
    expect(decrypt(legacyPlaintext)).toBe(legacyPlaintext);
  });

  it('encrypts and decrypts PAN numbers', () => {
    const pan = 'abcde1234f';
    const encrypted = encryptPan(pan);

    expect(encrypted).not.toBeNull();
    expect(isEncrypted(encrypted)).toBe(true);

    const decrypted = decryptPan(encrypted);
    expect(decrypted).toBe('ABCDE1234F'); // Encrypt normalizes to uppercase
  });

  it('encrypts and decrypts GSTIN numbers', () => {
    const gstin = '27ABCDE1234F1Z5';
    const encrypted = encryptGstin(gstin);

    expect(encrypted).not.toBeNull();
    expect(isEncrypted(encrypted)).toBe(true);

    const decrypted = decryptGstin(encrypted);
    expect(decrypted).toBe('27ABCDE1234F1Z5');
  });

  it('encrypts and decrypts BankDetails objects', () => {
    const bankDetails = {
      account_number: '50100987654321',
      ifsc_code: 'HDFC0001234',
      bank_name: 'HDFC Bank',
      beneficiary_name: 'Jane Doe',
    };

    const encryptedWrapper = encryptBankDetails(bankDetails);
    expect(encryptedWrapper).not.toBeNull();
    expect(encryptedWrapper?._encrypted).toBe(true);
    expect(typeof encryptedWrapper?.payload).toBe('string');
    expect(isEncrypted(encryptedWrapper?.payload)).toBe(true);

    const decrypted = decryptBankDetails(encryptedWrapper);
    expect(decrypted).toEqual(bankDetails);
  });

  it('handles legacy unencrypted BankDetails objects gracefully', () => {
    const legacyBank = {
      account_number: '1234567890',
      ifsc_code: 'ICIC0000001',
      bank_name: 'ICICI Bank',
      beneficiary_name: 'Legacy User',
    };

    const decrypted = decryptBankDetails(legacyBank);
    expect(decrypted).toEqual(legacyBank);
  });

  it('fails closed when ENCRYPTION_KEY is missing or matches a revoked key in production', () => {
    const prevKey = process.env.ENCRYPTION_KEY;
    const prevEnv = process.env.NODE_ENV;
    const syntheticRevokedKey = crypto.randomBytes(32);
    const unregister = registerRevokedKeyFingerprintForTest(
      crypto.createHash('sha256').update(syntheticRevokedKey).digest('hex')
    );
    try {
      delete process.env.ENCRYPTION_KEY;
      expect(() => encrypt('secret')).toThrow(/ENCRYPTION_KEY/);

      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      process.env.ENCRYPTION_KEY = syntheticRevokedKey.toString('hex');
      expect(() => encrypt('secret')).toThrow(/revoked key/);
    } finally {
      unregister();
      if (prevKey !== undefined) process.env.ENCRYPTION_KEY = prevKey;
      else delete process.env.ENCRYPTION_KEY;
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    }
  });

  it('safeDecrypt helpers recover gracefully from mismatched-key ciphertext without swallowing key config errors', () => {
    const encryptedPan = encryptPan('ABCDE1234F')!;
    const encryptedGstin = encryptGstin('27ABCDE1234F1Z5')!;
    const encryptedBank = encryptBankDetails({
      account_number: '50100987654321',
      ifsc_code: 'HDFC0001234',
      bank_name: 'HDFC Bank',
      beneficiary_name: 'Jane Doe',
    })!;

    // Normal decryption succeeds
    expect(safeDecrypt(encryptedPan)).toEqual({ value: 'ABCDE1234F', undecryptable: false });
    expect(safeDecryptPan(encryptedPan)).toEqual({ value: 'ABCDE1234F', undecryptable: false });
    expect(safeDecryptGstin(encryptedGstin)).toEqual({
      value: '27ABCDE1234F1Z5',
      undecryptable: false,
    });
    expect(safeDecryptBankDetails(encryptedBank).undecryptable).toBe(false);
    expect(safeDecryptBankDetails(encryptedBank).value?.account_number).toBe('50100987654321');

    // Empty / null inputs do not trigger undecryptable flag
    expect(safeDecryptPan(null)).toEqual({ value: null, undecryptable: false });
    expect(safeDecryptGstin('')).toEqual({ value: null, undecryptable: false });
    expect(safeDecryptBankDetails(null)).toEqual({ value: null, undecryptable: false });

    // Mismatched / rotated ENCRYPTION_KEY marks fields undecryptable instead of throwing
    const prevKey = process.env.ENCRYPTION_KEY;
    try {
      process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
      expect(safeDecrypt(encryptedPan)).toEqual({ value: null, undecryptable: true });
      expect(safeDecryptPan(encryptedPan)).toEqual({ value: null, undecryptable: true });
      expect(safeDecryptGstin(encryptedGstin)).toEqual({ value: null, undecryptable: true });
      expect(safeDecryptBankDetails(encryptedBank)).toEqual({ value: null, undecryptable: true });

      // Missing ENCRYPTION_KEY still fails closed
      delete process.env.ENCRYPTION_KEY;
      expect(() => safeDecryptPan(encryptedPan)).toThrow(/ENCRYPTION_KEY/);
    } finally {
      if (prevKey !== undefined) process.env.ENCRYPTION_KEY = prevKey;
      else delete process.env.ENCRYPTION_KEY;
    }
  });
});

