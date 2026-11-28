/**
 * Fintech-Grade Log Redaction and Safe Logger Utility
 *
 * Automatically redacts Indian PAN, GSTIN, Bank Account Numbers,
 * bearer tokens, secrets, and auth credentials from log outputs
 * to prevent accidental PII/financial leakage into observability sinks.
 */

// Common Indian and Fintech PII/financial regex patterns
const PAN_REGEX = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi;
const GSTIN_REGEX = /\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}\b/gi;
const BANK_ACCOUNT_REGEX = /\b[0-9]{9,18}\b/g;
const BEARER_AUTH_REGEX = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const PROVIDER_SECRET_REGEX =
  /\b(?:sb_secret_[A-Za-z0-9_\-]{12,}|eyJhbGciOi[A-Za-z0-9_\-.]{16,}|rzp_(?:live|test)_[A-Za-z0-9]{8,}|re_[A-Za-z0-9_]{16,}|AIza[0-9A-Za-z\-_]{20,}|EAA[A-Za-z0-9]{20,})\b/g;
const GENERIC_SECRET_KEY_NAMES = [
  'password',
  'passcode',
  'token',
  'secret',
  'apikey',
  'api_key',
  'authorization',
  'auth_header',
  'credential',
  'signature',
  'cookie',
  'pan',
  'gstin',
  'account_number',
  'accountnumber',
  'card_number',
  'cvv',
  'ifsc',
  'ifsc_code',
  'upi',
  'upi_id',
  'phone',
  'mobile',
  'phone_number',
  'contact_name',
  'contact_email',
  'contact_phone',
  'brand_contact',
  'pan_number',
  'gst_number',
  'beneficiary_name',
  'account_holder',
  'message_text',
  'message_body',
  'message_content',
  'private_key',
  'service_role',
  'cron_secret',
  'encryption_key',
];

/**
 * Mask an Indian bank account number leaving only the last 4 digits visible
 */
export function maskBankAccount(account: string): string {
  const clean = account.replace(/[^0-9]/g, '');
  if (clean.length < 4) return '••••';
  const last4 = clean.slice(-4);
  return `••••••••${last4}`;
}

/**
 * Mask an Indian PAN card number (e.g. ABCDE1234F -> ABCDE****F)
 */
export function maskPAN(pan: string): string {
  const clean = pan.toUpperCase().trim();
  if (clean.length !== 10) return '**********';
  return `${clean.slice(0, 5)}****${clean.slice(9)}`;
}

/**
 * Deep redaction function for strings, objects, and arrays
 */
export function redactSensitiveData(data: unknown): unknown {
  if (data === null || data === undefined) {
    return data;
  }

  if (typeof data === 'string') {
    let sanitized = data;

    // 1. Redact Authorization Bearer tokens & known API/payment secrets
    sanitized = sanitized.replace(BEARER_AUTH_REGEX, 'Bearer [REDACTED_TOKEN]');
    sanitized = sanitized.replace(PROVIDER_SECRET_REGEX, '[REDACTED_SECRET]');

    // 2. Redact PAN numbers
    sanitized = sanitized.replace(PAN_REGEX, (match) => maskPAN(match));

    // 3. Redact GSTIN numbers
    sanitized = sanitized.replace(GSTIN_REGEX, (match) => {
      return `${match.slice(0, 2)}***********${match.slice(-2)}`;
    });

    // 4. Redact Bank Account Numbers (standalone numeric sequences 9-18 digits)
    sanitized = sanitized.replace(BANK_ACCOUNT_REGEX, (match) => maskBankAccount(match));

    return sanitized;
  }

  if (Array.isArray(data)) {
    return data.map((item) => redactSensitiveData(item));
  }

  if (typeof data === 'object') {
    const sanitizedObj: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(data)) {
      const lowerKey = key.toLowerCase();

      // Check if key itself denotes a secret or sensitive financial credential
      const isSensitiveKey = GENERIC_SECRET_KEY_NAMES.some((s) => lowerKey.includes(s));

      if (isSensitiveKey && typeof value === 'string') {
        if (lowerKey.includes('pan')) {
          sanitizedObj[key] = maskPAN(value);
        } else if (lowerKey.includes('account')) {
          sanitizedObj[key] = maskBankAccount(value);
        } else {
          sanitizedObj[key] = '[REDACTED_SECRET]';
        }
      } else {
        sanitizedObj[key] = redactSensitiveData(value);
      }
    }

    return sanitizedObj;
  }

  return data;
}

/**
 * Fintech-Safe Structured Logger
 */
export const logger = {
  info: (message: string, context?: unknown) => {
    const safeContext = context !== undefined ? redactSensitiveData(context) : undefined;
    if (safeContext !== undefined) {
      console.info(`[INFO] ${redactSensitiveData(message)}`, safeContext);
    } else {
      console.info(`[INFO] ${redactSensitiveData(message)}`);
    }
  },

  warn: (message: string, context?: unknown) => {
    const safeContext = context !== undefined ? redactSensitiveData(context) : undefined;
    if (safeContext !== undefined) {
      console.warn(`[WARN] ${redactSensitiveData(message)}`, safeContext);
    } else {
      console.warn(`[WARN] ${redactSensitiveData(message)}`);
    }
  },

  error: (message: string, error?: unknown, context?: unknown) => {
    const safeContext = context !== undefined ? redactSensitiveData(context) : undefined;
    let safeError = error;

    if (error instanceof Error) {
      safeError = {
        name: error.name,
        message: redactSensitiveData(error.message),
        stack: redactSensitiveData(error.stack),
      };
    } else if (error !== undefined) {
      safeError = redactSensitiveData(error);
    }

    if (safeContext !== undefined) {
      console.error(`[ERROR] ${redactSensitiveData(message)}`, safeError, safeContext);
    } else if (safeError !== undefined) {
      console.error(`[ERROR] ${redactSensitiveData(message)}`, safeError);
    } else {
      console.error(`[ERROR] ${redactSensitiveData(message)}`);
    }
  },

  debug: (message: string, context?: unknown) => {
    if (process.env.NODE_ENV === 'production') return;
    const safeContext = context !== undefined ? redactSensitiveData(context) : undefined;
    if (safeContext !== undefined) {
      console.debug(`[DEBUG] ${redactSensitiveData(message)}`, safeContext);
    } else {
      console.debug(`[DEBUG] ${redactSensitiveData(message)}`);
    }
  },
};

