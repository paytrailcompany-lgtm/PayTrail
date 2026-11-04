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
 * Validates untrusted user prompt inputs for injection attempts,
 * policy violations, and deceptive guarantees.
 */
export function sanitizeAndValidatePromptInput(input: string, maxLen = 400): string {
  const clean = input.trim().slice(0, maxLen);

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

