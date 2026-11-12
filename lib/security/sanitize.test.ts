import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  escapeHtmlObject,
  sanitizeHttpUrl,
  sanitizeRenderableHref,
  sanitizeAvatarUrl,
  escapePostgrestFilterValue,
  sanitizeEmailHeader,
  sanitizeWhatsAppTemplateParam,
  serializeJsonLd,
} from './sanitize';

describe('HTML Sanitizer & XSS Prevention', () => {
  it('escapes dangerous HTML characters', () => {
    const dangerous = '<script>alert("XSS")</script>';
    const safe = escapeHtml(dangerous);

    expect(safe).not.toContain('<');
    expect(safe).not.toContain('>');
    expect(safe).not.toContain('"');
    expect(safe).toBe('&lt;script&gt;alert(&quot;XSS&quot;)&lt;&#x2F;script&gt;');
  });

  it('escapes attribute injection characters', () => {
    const input = '" onmouseover="alert(1)"';
    const safe = escapeHtml(input);

    expect(safe).toContain('&quot;');
    expect(safe).not.toContain('"');
  });

  it('handles null and undefined gracefully', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('handles numbers and booleans safely', () => {
    expect(escapeHtml(12345)).toBe('12345');
    expect(escapeHtml(true)).toBe('true');
  });

  it('deep escapes object structures', () => {
    const payload = {
      name: '<b>John</b>',
      details: {
        campaign: 'Spring & Fall "Deal"',
      },
    };

    const sanitized = escapeHtmlObject(payload);
    expect(sanitized.name).toBe('&lt;b&gt;John&lt;&#x2F;b&gt;');
    expect(sanitized.details.campaign).toBe('Spring &amp; Fall &quot;Deal&quot;');
  });

  it('normalizes valid http/https URLs and blocks javascript/data/vbscript/pseudo schemes', () => {
    expect(sanitizeHttpUrl('mamaearth.in')).toBe('https://mamaearth.in');
    expect(sanitizeHttpUrl('https://boat-lifestyle.com/pages/deals?ref=1')).toBe(
      'https://boat-lifestyle.com/pages/deals?ref=1'
    );
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeHttpUrl('javascript://comment?%0aalert(1)')).toBeNull();
    expect(sanitizeHttpUrl('JAVASCRIPT:alert(1)')).toBeNull();
    expect(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeHttpUrl('vbscript:msgbox(1)')).toBeNull();
    expect(sanitizeHttpUrl('//evil.example/phish')).toBeNull();
    expect(sanitizeHttpUrl('https://user:pass@evil.example')).toBeNull();
    expect(sanitizeRenderableHref('javascript://comment?%0aalert(1)')).toBeUndefined();
  });

  it('validates avatar URLs strictly (https only or internal /images/ path)', () => {
    expect(sanitizeAvatarUrl('/images/logo-mark.webp')).toBe('/images/logo-mark.webp');
    expect(sanitizeAvatarUrl('https://cdn.example.com/avatar.jpg')).toBe(
      'https://cdn.example.com/avatar.jpg'
    );
    expect(sanitizeAvatarUrl('http://cdn.example.com/avatar.jpg')).toBeNull();
    expect(sanitizeAvatarUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeAvatarUrl('data:image/svg+xml,<svg onload=alert(1)>')).toBeNull();
    expect(sanitizeAvatarUrl('https://127.0.0.1/avatar.jpg')).toBeNull();
    expect(sanitizeAvatarUrl('/images/../../etc/passwd')).toBeNull();
  });

  it('neutralizes PostgREST filter operators, email CRLF injection, WhatsApp newlines, and JSON-LD script breakouts', () => {
    expect(escapePostgrestFilterValue('test,id.eq.1,(hack)')).toBe('test id.eq.1 hack');
    expect(sanitizeEmailHeader('Hello\r\nBcc: attacker@evil.tld')).toBe(
      'Hello Bcc: attacker@evil.tld'
    );
    expect(sanitizeWhatsAppTemplateParam('Line1\nLine2\t\t   End')).toBe('Line1 Line2   End');
    expect(serializeJsonLd({ q: '</script><script>alert(1)</script>' })).not.toContain('</script>');
  });
});

