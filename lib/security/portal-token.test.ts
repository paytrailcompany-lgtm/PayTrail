import { describe, it, expect } from 'vitest';
import {
  generatePortalToken,
  hashPortalToken,
  hashClientIp,
} from './portal-token';

describe('Portal Token Cryptography & Security', () => {
  it('generates a 64-character (32-byte) hex token with SHA-256 hash', () => {
    const { rawToken, tokenHash } = generatePortalToken();

    expect(rawToken).toHaveLength(64);
    expect(tokenHash).toHaveLength(64);
    expect(/^[0-9a-f]{64}$/.test(rawToken)).toBe(true);
    expect(/^[0-9a-f]{64}$/.test(tokenHash)).toBe(true);
    expect(rawToken).not.toBe(tokenHash);
  });

  it('consistently produces the same SHA-256 hash for identical tokens', () => {
    const raw = 'a'.repeat(64);
    const hash1 = hashPortalToken(raw);
    const hash2 = hashPortalToken(raw);

    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);
  });

  it('generates unique tokens on each invocation (high entropy)', () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const { rawToken } = generatePortalToken();
      expect(tokens.has(rawToken)).toBe(false);
      tokens.add(rawToken);
    }
  });

  it('throws an error if an invalid or empty token is supplied for hashing', () => {
    expect(() => hashPortalToken('')).toThrow();
    expect(() => hashPortalToken(null as unknown as string)).toThrow();
  });

  it('anonymously hashes client IP addresses without revealing raw PII', () => {
    const ip = '192.168.1.1';
    const hash = hashClientIp(ip);

    expect(hash).toHaveLength(16);
    expect(hash).not.toContain(ip);
    expect(hashClientIp(ip)).toBe(hash);
  });

  it('throws if ENCRYPTION_KEY is unset when hashing client IPs', () => {
    const prevKey = process.env.ENCRYPTION_KEY;
    try {
      delete process.env.ENCRYPTION_KEY;
      expect(() => hashClientIp('192.168.1.1')).toThrow(/ENCRYPTION_KEY/);
    } finally {
      if (prevKey !== undefined) process.env.ENCRYPTION_KEY = prevKey;
    }
  });
});
