import { describe, it, expect } from 'vitest';
import { buildCspHeader, generateCspNonce } from './csp';

describe('Nonce-Based Content Security Policy (Group C)', () => {
  it('generates distinct cryptographic nonces', () => {
    const a = generateCspNonce();
    const b = generateCspNonce();
    expect(a.length).toBeGreaterThanOrEqual(16);
    expect(b.length).toBeGreaterThanOrEqual(16);
    expect(a).not.toBe(b);
  });

  it('excludes unsafe-inline and unsafe-eval from script-src in production', () => {
    const header = buildCspHeader({
      nonce: 'test_nonce_abc123',
      isDev: false,
      upgradeInsecureRequests: true,
    });

    const scriptSrc = header.split(';').find((d) => d.trim().startsWith('script-src'));
    expect(scriptSrc).toBeDefined();
    expect(scriptSrc).toContain("'nonce-test_nonce_abc123'");
    expect(scriptSrc).toContain("'strict-dynamic'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    expect(scriptSrc).toContain('https://checkout.razorpay.com');
    expect(scriptSrc).toContain('https://challenges.cloudflare.com');
    expect(scriptSrc).toContain('https://accounts.google.com/gsi/client');
    expect(scriptSrc).toContain('https://*.i.posthog.com');
    expect(scriptSrc).toContain('https://*.posthog.com');
    expect(header).toContain('frame-src');
    expect(header).toContain('https://challenges.cloudflare.com');
    expect(header).toContain('https://accounts.google.com');
    expect(header).toContain('connect-src');
    expect(header).toContain('https://*.i.posthog.com');
    expect(header).toContain('upgrade-insecure-requests');
  });

  it('permits unsafe-eval only in development mode and omits upgrade-insecure-requests on local HTTP', () => {
    const devHeader = buildCspHeader({
      nonce: 'dev_nonce',
      isDev: true,
      upgradeInsecureRequests: false,
    });

    const scriptSrc = devHeader.split(';').find((d) => d.trim().startsWith('script-src'));
    expect(scriptSrc).toContain("'unsafe-eval'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(devHeader).not.toContain('upgrade-insecure-requests');
  });
});
