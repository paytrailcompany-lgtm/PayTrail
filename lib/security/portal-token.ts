import 'server-only';
import crypto from 'node:crypto';

/**
 * Generates a cryptographically secure 32-byte (256-bit entropy) raw token
 * and its SHA-256 hash for database storage.
 *
 * RAW tokens are NEVER stored in the database.
 */
export function generatePortalToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashPortalToken(rawToken);
  return { rawToken, tokenHash };
}

/**
 * Computes the SHA-256 hash of a raw token for database query comparison.
 */
export function hashPortalToken(rawToken: string): string {
  if (!rawToken || typeof rawToken !== 'string') {
    throw new Error('Raw token must be a non-empty string');
  }
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

/**
 * Hashes client IP address with a salt so raw IPs are never stored as PII in audit tables.
 */
export function hashClientIp(ip: string): string {
  const salt = process.env.ENCRYPTION_KEY?.trim();
  if (!salt) {
    throw new Error('CRITICAL: ENCRYPTION_KEY is required for salted IP hashing.');
  }
  return crypto
    .createHmac('sha256', salt)
    .update(ip)
    .digest('hex')
    .slice(0, 16);
}
