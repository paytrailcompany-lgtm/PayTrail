import { describe, it, expect } from 'vitest';
import { sanitizeRedirectUrl } from './redirect';

describe('Open Redirect Sanitizer', () => {
  it('allows safe relative paths', () => {
    expect(sanitizeRedirectUrl('/dashboard')).toBe('/dashboard');
    expect(sanitizeRedirectUrl('/deals/123?tab=invoices')).toBe('/deals/123?tab=invoices');
    expect(sanitizeRedirectUrl('/invoices/new')).toBe('/invoices/new');
  });

  it('rejects external absolute URLs', () => {
    expect(sanitizeRedirectUrl('https://evil.com/phishing')).toBe('/dashboard');
    expect(sanitizeRedirectUrl('http://attacker.org')).toBe('/dashboard');
  });

  it('rejects protocol-relative URLs', () => {
    expect(sanitizeRedirectUrl('//evil.com')).toBe('/dashboard');
    expect(sanitizeRedirectUrl('/\\evil.com')).toBe('/dashboard');
    expect(sanitizeRedirectUrl('\\\\evil.com')).toBe('/dashboard');
  });

  it('rejects malicious pseudo-protocols like javascript:', () => {
    expect(sanitizeRedirectUrl('javascript:alert(1)')).toBe('/dashboard');
    expect(sanitizeRedirectUrl('data:text/html,<script>alert(1)</script>')).toBe('/dashboard');
    expect(sanitizeRedirectUrl('vbscript:msgbox(1)')).toBe('/dashboard');
  });

  it('strips CRLF injection characters', () => {
    expect(sanitizeRedirectUrl('/dashboard\r\nSet-Cookie: evil=1')).toBe('/dashboardSet-Cookie: evil=1');
  });

  it('falls back to custom fallback if provided', () => {
    expect(sanitizeRedirectUrl('https://malicious.com', '/onboarding')).toBe('/onboarding');
    expect(sanitizeRedirectUrl(null, '/login')).toBe('/login');
    expect(sanitizeRedirectUrl('', '/settings')).toBe('/settings');
  });
});

