import 'server-only';
import crypto from 'node:crypto';
import type { BankDetails, Json } from '@/lib/types/database';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit IV recommended for GCM
const PREFIX = 'v1:';

// SHA-256 fingerprint of the legacy fallback key once exposed in git history.
// Checked in production to refuse booting or encrypting with a known-leaked key.
export const COMPROMISED_ENCRYPTION_KEY_SHA256 =
  '8dd7bbbb5c80ad06ebae249816c78fa6be96776004f4ad9337441df11c2c645b';

const revokedKeyFingerprints = new Set<string>([COMPROMISED_ENCRYPTION_KEY_SHA256]);

export function registerRevokedKeyFingerprintForTest(hash: string): () => void {
  revokedKeyFingerprints.add(hash);
  return () => revokedKeyFingerprints.delete(hash);
}

export function isCompromisedEncryptionKey(keyBuf: Buffer): boolean {
  const fingerprint = crypto.createHash('sha256').update(keyBuf).digest('hex');
  return revokedKeyFingerprints.has(fingerprint);
}

/**
 * Resolves and validates the 256-bit symmetric encryption key from environment.
 * Fails closed whenever ENCRYPTION_KEY is missing, malformed, or compromised in production.
 */
function parseKeyMaterial(rawKey: string): Buffer {
  const trimmed = rawKey.trim();

  if (trimmed.length === 64 && /^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }

  const base64Buf = Buffer.from(trimmed, 'base64');
  if (base64Buf.length === 32 && base64Buf.toString('base64') === trimmed) {
    return base64Buf;
  }

  if (Buffer.byteLength(trimmed, 'utf8') === 32 && trimmed.length !== 64) {
    return Buffer.from(trimmed, 'utf8');
  }

  throw new Error(
    'Invalid ENCRYPTION_KEY length or encoding. Expected 256-bit key (64 hex chars, 44-char base64, or 32 bytes).'
  );
}

function getEncryptionKey(): Buffer {
  const envKey = process.env.ENCRYPTION_KEY?.trim() || process.env.NEW_KEY?.trim();

  if (!envKey) {
    throw new Error(
      'CRITICAL: ENCRYPTION_KEY environment variable is required and has no fallback.'
    );
  }

  const keyBuf = parseKeyMaterial(envKey);

  if (process.env.NODE_ENV === 'production' && isCompromisedEncryptionKey(keyBuf)) {
    throw new Error(
      'CRITICAL: ENCRYPTION_KEY matches a revoked key fingerprint. Rotate ENCRYPTION_KEY before running in production.'
    );
  }

  return keyBuf;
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

export interface SafeDecryptResult<T> {
  value: T | null;
  undecryptable: boolean;
}

function safeDecryptWith<T>(readFn: () => T | null): SafeDecryptResult<T> {
  // Validate key configuration upfront so missing/compromised ENCRYPTION_KEY still fails closed.
  getEncryptionKey();
  try {
    return { value: readFn(), undecryptable: false };
  } catch {
    return { value: null, undecryptable: true };
  }
}

/**
 * Safely decrypts a string payload without throwing on mismatched/corrupt ciphertext.
 * Server configuration errors (missing or revoked ENCRYPTION_KEY) still throw.
 */
export function safeDecrypt(ciphertext: string | null | undefined): SafeDecryptResult<string> {
  if (!ciphertext) return { value: null, undecryptable: false };
  return safeDecryptWith(() => decrypt(ciphertext) || null);
}

/**
 * Safely decrypts PAN without crashing pages if a record was encrypted under an older key.
 */
export function safeDecryptPan(pan: string | null | undefined): SafeDecryptResult<string> {
  if (!pan) return { value: null, undecryptable: false };
  return safeDecryptWith(() => decryptPan(pan));
}

/**
 * Safely decrypts GSTIN without crashing pages if a record was encrypted under an older key.
 */
export function safeDecryptGstin(gstin: string | null | undefined): SafeDecryptResult<string> {
  if (!gstin) return { value: null, undecryptable: false };
  return safeDecryptWith(() => decryptGstin(gstin));
}

/**
 * Safely decrypts BankDetails without crashing pages if a record was encrypted under an older key.
 */
export function safeDecryptBankDetails(data: unknown): SafeDecryptResult<BankDetails> {
  if (!data) return { value: null, undecryptable: false };
  return safeDecryptWith(() => decryptBankDetails(data));
}

/**
 * Encrypts a Meta WhatsApp access token or app secret with AES-256-GCM.
 * Extracts the trailing 4 characters for safe identification in UI and logs.
 */
export function encryptWhatsAppSecret(secret: string): {
  encrypted: string;
  last4: string;
  keyVersion: string;
} {
  if (!secret || typeof secret !== 'string') {
    throw new Error('Invalid secret provided for WhatsApp encryption');
  }

  const trimmed = secret.trim();
  const last4 = trimmed.length >= 4 ? trimmed.slice(-4) : trimmed;
  const encrypted = encrypt(trimmed);

  return {
    encrypted,
    last4,
    keyVersion: 'v1',
  };
}

/**
 * Decrypts a Meta WhatsApp access token or app secret.
 */
export function decryptWhatsAppSecret(encryptedSecret: string): string {
  return decrypt(encryptedSecret);
}

/**
 * Generates a cryptographically strong, high-entropy 32-character hex verification token
 * for Meta WhatsApp per-connection Webhook handshakes.
 */
export function generateWebhookVerifyToken(): string {
  return crypto.randomBytes(16).toString('hex');
}


