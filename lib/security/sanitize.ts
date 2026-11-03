/**
 * HTML Entity Sanitizer for XSS Prevention
 *
 * Encodes special characters into safe HTML entities to prevent
 * cross-site scripting and HTML injection in transactional email
 * templates (Resend) and rendered documents.
 */

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '/': '&#x2F;',
  '`': '&#x60;',
  '=': '&#x3D;',
};

const HTML_ESCAPE_REGEX = /[&<>"'`=/]/g;

/**
 * Escapes unsafe characters in a string for safe embedding into HTML markup
 */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  const str = String(value);
  return str.replace(HTML_ESCAPE_REGEX, (char) => HTML_ESCAPE_MAP[char] || char);
}

/**
 * Deep sanitizes all string properties in an object or array for HTML embedding
 */
export function escapeHtmlObject<T>(input: T): T {
  if (typeof input === 'string') {
    return escapeHtml(input) as unknown as T;
  }

  if (Array.isArray(input)) {
    return input.map((item) => escapeHtmlObject(item)) as unknown as T;
  }

  if (typeof input === 'object' && input !== null) {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input)) {
      result[key] = escapeHtmlObject(val);
    }
    return result as T;
  }

  return input;
}

