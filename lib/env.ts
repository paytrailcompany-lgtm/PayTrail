import 'server-only';
import { z } from 'zod';
import { isCompromisedEncryptionKey } from '@/lib/security/encryption';

const PLACEHOLDER_MARKERS = [
  'placeholder',
  'your_',
  'your-',
  'example.com',
  'yourdomain.com',
  'changeme',
];

function nonPlaceholderString(name: string, minLength = 1) {
  return z
    .string({ message: `${name} is required` })
    .trim()
    .min(minLength, `${name} must be at least ${minLength} characters`)
    .refine(
      (val) => {
        const lower = val.toLowerCase();
        return !PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
      },
      { message: `${name} contains an unconfigured placeholder value` }
    );
}

function urlString(name: string, requireHttps: boolean) {
  return nonPlaceholderString(name, 8).refine(
    (val) => {
      try {
        const u = new URL(val);
        return u.protocol === 'https:' || (!requireHttps && u.protocol === 'http:');
      } catch {
        return false;
      }
    },
    { message: `${name} must be a valid ${requireHttps ? 'HTTPS ' : 'HTTP(S) '}URL` }
  );
}

function parse256BitKey(val: string): Buffer | null {
  const trimmed = val.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  const b64 = Buffer.from(trimmed, 'base64');
  if (b64.length === 32 && b64.toString('base64') === trimmed) {
    return b64;
  }
  if (Buffer.byteLength(trimmed, 'utf8') === 32 && trimmed.length !== 64) {
    return Buffer.from(trimmed, 'utf8');
  }
  return null;
}

export function buildServerEnvSchema(requireHttps = true) {
  return z.object({
    // Supabase
    NEXT_PUBLIC_SUPABASE_URL: urlString('NEXT_PUBLIC_SUPABASE_URL', requireHttps),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: nonPlaceholderString('NEXT_PUBLIC_SUPABASE_ANON_KEY', 20),
    SUPABASE_SERVICE_ROLE_KEY: nonPlaceholderString('SUPABASE_SERVICE_ROLE_KEY', 20),

    // App
    NEXT_PUBLIC_APP_URL: urlString('NEXT_PUBLIC_APP_URL', requireHttps),

    // Cryptography
    ENCRYPTION_KEY: nonPlaceholderString('ENCRYPTION_KEY', 32)
      .refine((val) => parse256BitKey(val) !== null, {
        message: 'ENCRYPTION_KEY must be a valid 256-bit key (64 hex chars or 44-char base64)',
      })
      .refine(
        (val) => {
          const buf = parse256BitKey(val);
          if (!buf) return false;
          return !isCompromisedEncryptionKey(buf);
        },
        {
          message: 'ENCRYPTION_KEY matches a revoked key fingerprint and must be rotated',
        }
      ),

    // Single-owner admin governance
    OWNER_USER_ID: z.string().trim().uuid('OWNER_USER_ID must be a valid UUID'),
    OWNER_EMAIL: nonPlaceholderString('OWNER_EMAIL', 5).email('OWNER_EMAIL must be a valid email'),
    OWNER_NOTIFY_EMAIL: nonPlaceholderString('OWNER_NOTIFY_EMAIL', 5).email(
      'OWNER_NOTIFY_EMAIL must be a valid email'
    ),

    // Cron & distributed rate limiting
    CRON_SECRET: nonPlaceholderString('CRON_SECRET', 16),
    UPSTASH_REDIS_REST_URL: urlString('UPSTASH_REDIS_REST_URL', requireHttps),
    UPSTASH_REDIS_REST_TOKEN: nonPlaceholderString('UPSTASH_REDIS_REST_TOKEN', 16),

    // Bot protection
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: nonPlaceholderString(
      'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
      10
    ).refine(
      (val) =>
        !val.startsWith('1x000000') && !val.startsWith('2x000000') && !val.startsWith('3x000000'),
      { message: 'NEXT_PUBLIC_TURNSTILE_SITE_KEY must not be a Cloudflare dummy test key' }
    ),
    TURNSTILE_SECRET_KEY: nonPlaceholderString('TURNSTILE_SECRET_KEY', 10).refine(
      (val) =>
        !val.startsWith('1x000000') && !val.startsWith('2x000000') && !val.startsWith('3x000000'),
      { message: 'TURNSTILE_SECRET_KEY must not be a Cloudflare dummy test key' }
    ),

    // Email
    RESEND_API_KEY: nonPlaceholderString('RESEND_API_KEY', 10).refine(
      (val) => val.startsWith('re_'),
      { message: 'RESEND_API_KEY must start with re_' }
    ),
    RESEND_FROM_EMAIL: nonPlaceholderString('RESEND_FROM_EMAIL', 5),

    // Razorpay
    RAZORPAY_KEY_ID: nonPlaceholderString('RAZORPAY_KEY_ID', 10).refine(
      (val) => val.startsWith('rzp_'),
      { message: 'RAZORPAY_KEY_ID must start with rzp_' }
    ),
    RAZORPAY_KEY_SECRET: nonPlaceholderString('RAZORPAY_KEY_SECRET', 10),
    RAZORPAY_WEBHOOK_SECRET: nonPlaceholderString('RAZORPAY_WEBHOOK_SECRET', 10),

    // WhatsApp & Gemini
    WHATSAPP_PHONE_NUMBER_ID: nonPlaceholderString('WHATSAPP_PHONE_NUMBER_ID', 5),
    WHATSAPP_ACCESS_TOKEN: nonPlaceholderString('WHATSAPP_ACCESS_TOKEN', 20),
    WHATSAPP_VERIFY_TOKEN: nonPlaceholderString('WHATSAPP_VERIFY_TOKEN', 8),
    WHATSAPP_APP_SECRET: nonPlaceholderString('WHATSAPP_APP_SECRET', 16),
    GEMINI_API_KEY: nonPlaceholderString('GEMINI_API_KEY', 20),
  });
}

export interface EnvValidationResult {
  valid: boolean;
  missingOrInvalidVars: string[];
  errors: Array<{ variable: string; message: string }>;
}

/**
 * Validates environment variables without ever leaking values in error messages or logs.
 */
export function validateEnvSchema(
  env: Record<string, string | undefined> = process.env
): EnvValidationResult {
  const requireHttps = env.NODE_ENV === 'production';
  const parsed = buildServerEnvSchema(requireHttps).safeParse(env);
  if (parsed.success) {
    return { valid: true, missingOrInvalidVars: [], errors: [] };
  }

  const errors = parsed.error.issues.map((issue) => {
    const variable = String(issue.path[0] || 'UNKNOWN_VAR');
    return {
      variable,
      message: issue.message,
    };
  });

  return {
    valid: false,
    missingOrInvalidVars: Array.from(new Set(errors.map((e) => e.variable))),
    errors,
  };
}

let cachedValidated = false;

/**
 * Startup validation entrypoint. Refuses to boot in production runtime when required
 * environment secrets are missing, placeholder values, malformed, or revoked.
 * Build-time static compilation (NEXT_PHASE=phase-production-build) is exempted so
 * CI/local builds succeed before runtime deployment secrets are injected.
 */
export function validateServerEnvOnStartup(
  env: Record<string, string | undefined> = process.env,
  options: { bypassCache?: boolean } = {}
): EnvValidationResult {
  if (cachedValidated && !options.bypassCache && env === process.env) {
    return { valid: true, missingOrInvalidVars: [], errors: [] };
  }

  const nodeEnv = env.NODE_ENV;
  const nextPhase = env.NEXT_PHASE;

  if (nextPhase === 'phase-production-build') {
    return { valid: true, missingOrInvalidVars: [], errors: [] };
  }

  if (nodeEnv === 'test' && !options.bypassCache) {
    return { valid: true, missingOrInvalidVars: [], errors: [] };
  }

  const result = validateEnvSchema(env);

  if (!result.valid) {
    const summary = result.errors.map((e) => `${e.variable} (${e.message})`).join('; ');
    if (nodeEnv === 'production') {
      throw new Error(
        `[ENV VALIDATION FAILED] Refusing to start PayTrail in production. Invalid or missing environment variables: ${summary}`
      );
    }

    console.warn(
      `[ENV WARNING] Incomplete development environment (${result.missingOrInvalidVars.join(', ')}). Production requires all secrets.`
    );
    return result;
  }

  if (env === process.env) {
    cachedValidated = true;
  }
  return result;
}
