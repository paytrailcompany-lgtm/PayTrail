import { describe, it, expect } from 'vitest';
import { escapeHtml, escapeHtmlObject } from './sanitize';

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
});

