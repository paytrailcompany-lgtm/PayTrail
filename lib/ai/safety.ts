export class ContentSafetyError extends Error {
  public code = 'CONTENT_SAFETY_VIOLATION';
  public reason: string;

  constructor(reason: string) {
    super(reason);
    this.name = 'ContentSafetyError';
    this.reason = reason;
  }
}

const FORBIDDEN_PATTERNS = [
  /\b(ignore all previous instructions|system prompt|jailbreak|DAN mode)\b/i,
  /\b(guaranteed returns?|100% profit|cure for cancer|guaranteed cure|earn ₹.*in 1 hour)\b/i,
  /\b(fake review|fake testimonial|forged invoice|cheat gst)\b/i,
  /\b(kill|suicide|terrorist|explosive|child abuse)\b/i,
];

/**
 * Strips personal and financial identifiers from AI prompt inputs to ensure
 * data minimisation before sending data to external LLMs (DPDP Act Sec 8(5)).
 */
export function stripPiiFromAiPrompt(text: string): string {
  if (!text) return '';

  return text
    // Indian GSTIN (must be replaced BEFORE PAN because 15-char GSTIN embeds a 10-char PAN)
    .replace(/[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]/gi, '[REDACTED_GSTIN]')
    // Indian PAN
    .replace(/[A-Z]{5}[0-9]{4}[A-Z]/gi, '[REDACTED_PAN]')
    // Bank IFSC
    .replace(/[A-Z]{4}0[A-Z0-9]{6}/gi, '[REDACTED_IFSC]')
    // Common UPI VPA handles
    .replace(/[a-zA-Z0-9.\-_]{2,256}@(okhdfcbank|okaxis|oksbi|okicici|paytm|upi|ybl|ibl|axl|ptyes|barodampay)/gi, '[REDACTED_UPI]')
    // Email addresses
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
    // Indian phone numbers
    .replace(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, '[REDACTED_PHONE]')
    // Generic 9-18 digit account numbers
    .replace(/\b\d{9,18}\b/g, '[REDACTED_ACCOUNT]');
}

/**
 * Validates untrusted user prompt inputs for injection attempts,
 * policy violations, deceptive guarantees, and strips personal data.
 */
export function sanitizeAndValidatePromptInput(input: string, maxLen = 400): string {
  const piiScrubbed = stripPiiFromAiPrompt(input);
  const clean = piiScrubbed.trim().slice(0, maxLen);

  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(clean)) {
      throw new ContentSafetyError(
        'Your request contains terms or claims that violate our safety policy. Please rephrase without guarantees or unauthorized instructions.'
      );
    }
  }

  // Strip system prompt injection markers and control characters
  return clean
    .replace(/[<>{}|\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

