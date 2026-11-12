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

const CONTROL_OR_WHITESPACE_REGEX = /[\u0000-\u001F\u007F\s\\]/;
const EXPLICIT_SCHEME_REGEX = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * Normalizes and validates an external HTTP(S) URL for safe href storage and rendering.
 * Blocks javascript:, data:, vbscript:, file:, protocol-relative //, control chars,
 * embedded credentials, and pseudo-hostnames like https://javascript.
 */
export function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  // Reject embedded control chars, whitespace, backslashes, or protocol-relative URLs
  if (CONTROL_OR_WHITESPACE_REGEX.test(trimmed) || trimmed.startsWith('//')) {
    return null;
  }

  // If caller included an explicit scheme, strictly require http:// or https://
  if (EXPLICIT_SCHEME_REGEX.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.') || host.startsWith('.') || host.endsWith('..') || host.endsWith('.')) {
      return null;
    }
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return null;
    }

    // Preserve concise canonical form when no explicit path/query/hash exists
    if (parsed.pathname === '/' && !parsed.search && !parsed.hash) {
      return `${parsed.protocol}//${parsed.host}`;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Runtime render-time guard for <a href={...}> bindings expecting external web URLs.
 */
export function sanitizeRenderableHref(raw: unknown): string | undefined {
  return sanitizeHttpUrl(raw) ?? undefined;
}

const PRIVATE_HOST_REGEX =
  /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]|localhost$)/i;

/**
 * Validates creator avatar URLs: allows internal /images/* static paths or public https:// URLs.
 */
export function sanitizeAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed || CONTROL_OR_WHITESPACE_REGEX.test(trimmed)) {
    return null;
  }

  // Safe first-party image path under /images/
  if (trimmed.startsWith('/images/') && !trimmed.includes('..')) {
    return trimmed;
  }

  // External avatars must strictly use https:// (never http://, javascript:, data:, or internal IPs)
  if (!/^https:\/\//i.test(trimmed)) {
    return null;
  }

  const normalized = sanitizeHttpUrl(trimmed);
  if (!normalized || !normalized.startsWith('https://')) {
    return null;
  }

  try {
    const parsed = new URL(normalized);
    if (PRIVATE_HOST_REGEX.test(parsed.hostname)) {
      return null;
    }
    return normalized;
  } catch {
    return null;
  }
}

/**
 * Strips PostgREST boolean/filter syntax operators (commas, parentheses, wildcards,
 * backslashes, control characters) before interpolation into .or() expressions.
 */
export function escapePostgrestFilterValue(raw: unknown, maxLength = 100): string {
  if (typeof raw !== 'string') {
    return '';
  }

  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[,()*\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Strips CR/LF/NUL from email headers (Subject, Reply-To display names) to prevent SMTP header injection.
 */
export function sanitizeEmailHeader(raw: unknown, maxLength = 250): string {
  if (raw === null || raw === undefined) {
    return '';
  }
  return String(raw)
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Normalizes WhatsApp Cloud API template parameters (strips control chars, newlines, tabs,
 * and collapses >3 consecutive spaces per Meta Cloud API template parameter rules).
 */
export function sanitizeWhatsAppTemplateParam(raw: unknown, maxLength = 1024): string {
  if (raw === null || raw === undefined) {
    return '';
  }
  return String(raw)
    .replace(/[\u0000-\u001F\u007F\r\n\t]+/g, ' ')
    .replace(/ {4,}/g, '   ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Serializes JSON-LD safely for <script type="application/ld+json"> so embedded
 * data can never terminate the enclosing script tag.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

