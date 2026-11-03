import 'server-only';
import crypto from 'node:crypto';
import type { BankDetails, Json } from '@/lib/types/database';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit IV recommended for GCM
const PREFIX = 'v1:';

const DEV_FALLBACK_KEY = 'd49e9d0d08d204c0f8c4c2d01d0ec2a9a4e3240a34050fea75eab5142d14dbff';

/**
 * Resolves the 256-bit symmetric encryption key from environment
 */
function getEncryptionKey(): Buffer {
  const envKey = process.env.ENCRYPTION_KEY;

  if (!envKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'CRITICAL: ENCRYPTION_KEY environment variable is missing in production. Halting for data safety.'
      );
    }
    return Buffer.from(DEV_FALLBACK_KEY, 'hex');
  }

  // Support 64-char hex string
  if (envKey.length === 64) {
    return Buffer.from(envKey, 'hex');
  }

  // Support 44-char base64 string
  const buf = Buffer.from(envKey, 'base64');
  if (buf.length === 32) {
    return buf;
  }

  // Support raw 32-byte utf8
  if (Buffer.byteLength(envKey, 'utf8') === 32) {
    return Buffer.from(envKey, 'utf8');
  }

  throw new Error(
    'Invalid ENCRYPTION_KEY length. Expected 256-bit key (64 hex characters or 32 bytes).'
  );
}

/**
 * Checks if a string has already been encrypted with the v1 scheme
 */
export function isEncrypted(value: string | null | undefined): boolean {
  if (!value || typeof value !== 'string') return false;
  return value.startsWith(PREFIX);
}

/**
 * Encrypts a plaintext string using AES-256-GCM
 * Returns formatted string: "v1:<iv_hex>:<auth_tag_hex>:<ciphertext_hex>"
 */
export function encrypt(plaintext: string): string {
  if (!plaintext) return '';
  if (isEncrypted(plaintext)) return plaintext;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag().toString('hex');
  const ivHex = iv.toString('hex');

  return `${PREFIX}${ivHex}:${authTag}:${encrypted}`;
}

/**
 * Decrypts a ciphertext string using AES-256-GCM.
 * Backwards compatible: returns plaintext unchanged if not encrypted.
 */
export function decrypt(ciphertext: string | null | undefined): string {
  if (!ciphertext) return '';
  if (!isEncrypted(ciphertext)) {
    // Backwards compatibility with unencrypted legacy records
    return ciphertext;
  }

  try {
    const key = getEncryptionKey();
    const parts = ciphertext.slice(PREFIX.length).split(':');

    if (parts.length !== 3) {
      throw new Error('Malformed encrypted payload structure');
    }

    const [ivHex, authTagHex, encryptedDataHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedDataHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (err) {
    throw new Error(
      `Decryption failed: integrity check or authentication tag mismatch (${(err as Error).message})`
    );
  }
}

/**
 * Encrypts an Indian PAN card number
 */
export function encryptPan(pan: string | null | undefined): string | null {
  if (!pan) return '';
  const trimmed = pan.toUpperCase().trim();
  if (!trimmed) return '';
  return encrypt(trimmed);
}

/**
 * Decrypts an Indian PAN card number
 */
export function decryptPan(pan: string | null | undefined): string | null {
  if (!pan) return null;
  const decrypted = decrypt(pan);
  return decrypted || null;
}

/**
 * Encrypts an Indian GSTIN number
 */
export function encryptGstin(gstin: string | null | undefined): string | null {
  if (!gstin) return null;
  const trimmed = gstin.toUpperCase().trim();
  if (!trimmed) return null;
  return encrypt(trimmed);
}

/**
 * Decrypts an Indian GSTIN number
 */
export function decryptGstin(gstin: string | null | undefined): string | null {
  if (!gstin) return null;
  const decrypted = decrypt(gstin);
  return decrypted || null;
}

/**
 * Encrypted Bank Details wrapper type stored in PostgreSQL JSONB
 */
export interface EncryptedBankDetailsWrapper {
  _encrypted: true;
  payload: string;
}

/**
 * Encrypts Indian Bank settlement coordinates as an authenticated ciphertext JSON object
 */
export function encryptBankDetails(
  details: BankDetails | null | undefined
): EncryptedBankDetailsWrapper | null {
  if (!details || (!details.account_number && !details.ifsc_code)) {
    return null;
  }

  const serialized = JSON.stringify(details);
  const cipher = encrypt(serialized);

  return {
    _encrypted: true,
    payload: cipher,
  };
}

/**
 * Decrypts Indian Bank settlement coordinates.
 * Supports both encrypted wrappers and legacy plaintext BankDetails objects.
 */
export function decryptBankDetails(data: unknown): BankDetails | null {
  if (!data) return null;

  // Case 1: Encrypted wrapper
  if (
    typeof data === 'object' &&
    data !== null &&
    '_encrypted' in data &&
    (data as EncryptedBankDetailsWrapper)._encrypted === true &&
    typeof (data as EncryptedBankDetailsWrapper).payload === 'string'
  ) {
    const rawJson = decrypt((data as EncryptedBankDetailsWrapper).payload);
    if (!rawJson) return null;
    try {
      return JSON.parse(rawJson) as BankDetails;
    } catch {
      return null;
    }
  }

  // Case 2: Legacy unencrypted BankDetails object
  if (typeof data === 'object' && data !== null) {
    return data as BankDetails;
  }

  return null;
}

