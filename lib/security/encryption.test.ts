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
});

