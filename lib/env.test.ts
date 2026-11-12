import crypto from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { registerRevokedKeyFingerprintForTest } from '@/lib/security/encryption';
import { validateEnvSchema, validateServerEnvOnStartup } from './env';

function createValidProductionEnv(): Record<string, string> {
  return {
    NODE_ENV: 'production',
    NEXT_PUBLIC_SUPABASE_URL: 'https://vtanunddnletdcemnxya.supabase.co',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test_public_anon_key_payload_string_12345',
    SUPABASE_SERVICE_ROLE_KEY: 'test_rotated_service_key_payload_12345',
    NEXT_PUBLIC_APP_URL: 'https://paytrail.today',
    ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    OWNER_USER_ID: '11111111-2222-4333-8444-555555555555',
    OWNER_EMAIL: 'founder@paytrail.today',
    OWNER_NOTIFY_EMAIL: 'alerts@paytrail.today',
    CRON_SECRET: 'cron_secret_random_32_bytes_hex_value',
    UPSTASH_REDIS_REST_URL: 'https://usable-lion-12345.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'upstash_token_valid_test_material',
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAAACCCCCCCCCCCCCC',
    TURNSTILE_SECRET_KEY: '0x4AAAAAAADDDDDDDDDDDDDDDD',
    RESEND_API_KEY: 're_mock_valid_format_key_value',
    RESEND_FROM_EMAIL: 'PayTrail Support <billing@notifications.paytrail.today>',
    RAZORPAY_KEY_ID: 'rzp_test_mock_key_id_1234',
    RAZORPAY_KEY_SECRET: 'rzp_secret_mock_value_1234',
    RAZORPAY_WEBHOOK_SECRET: 'rzp_whsec_mock_value_1234',
    WHATSAPP_PHONE_NUMBER_ID: '123456789012345',
    WHATSAPP_ACCESS_TOKEN: 'meta_mock_system_user_token_value',
    WHATSAPP_VERIFY_TOKEN: 'verify_tok_random_string',
    WHATSAPP_APP_SECRET: 'meta_app_secret_mock_123456',
    GEMINI_API_KEY: 'gemini_mock_valid_length_key_value',
  };
}

describe('Startup Environment Variable Validation (Zod)', () => {
  it('passes when all required production secrets are valid', () => {
    const validEnv = createValidProductionEnv();
    const res = validateEnvSchema(validEnv);
    expect(res.valid).toBe(true);
    expect(res.missingOrInvalidVars).toEqual([]);
  });

  it('refuses to start in production when a required secret is missing', () => {
    const incomplete = createValidProductionEnv();
    delete incomplete.UPSTASH_REDIS_REST_TOKEN;
    delete incomplete.CRON_SECRET;

    expect(() =>
      validateServerEnvOnStartup(incomplete, { bypassCache: true })
    ).toThrow(/Refusing to start PayTrail in production/);
  });

  it('never leaks raw secret values inside thrown validation error messages', () => {
    const badEnv = createValidProductionEnv();
    badEnv.SUPABASE_SERVICE_ROLE_KEY = 'tiny_raw_key';
    badEnv.RAZORPAY_KEY_SECRET = '';

    let thrownMessage = '';
    try {
      validateServerEnvOnStartup(badEnv, { bypassCache: true });
    } catch (err) {
      thrownMessage = (err as Error).message;
    }

    expect(thrownMessage).toContain('SUPABASE_SERVICE_ROLE_KEY');
    expect(thrownMessage).toContain('RAZORPAY_KEY_SECRET');
    expect(thrownMessage).not.toContain('tiny_raw_key');
    expect(thrownMessage).not.toContain(badEnv.ENCRYPTION_KEY);
    expect(thrownMessage).not.toContain(badEnv.GEMINI_API_KEY);
  });

  it('rejects placeholder values, dummy Turnstile keys, non-HTTPS prod URLs, and revoked ENCRYPTION_KEY', () => {
    const badEnv = createValidProductionEnv();
    const revokedBuf = Buffer.from(badEnv.ENCRYPTION_KEY, 'hex');
    const unregister = registerRevokedKeyFingerprintForTest(
      crypto.createHash('sha256').update(revokedBuf).digest('hex')
    );

    try {
      badEnv.RESEND_API_KEY = 're_placeholder_key';
      badEnv.TURNSTILE_SECRET_KEY = '1x0000000000000000000000000000000AA';
      badEnv.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';

      const res = validateEnvSchema(badEnv);
      expect(res.valid).toBe(false);
      expect(res.missingOrInvalidVars).toContain('RESEND_API_KEY');
      expect(res.missingOrInvalidVars).toContain('TURNSTILE_SECRET_KEY');
      expect(res.missingOrInvalidVars).toContain('NEXT_PUBLIC_APP_URL');
      expect(res.missingOrInvalidVars).toContain('ENCRYPTION_KEY');
    } finally {
      unregister();
    }
  });

  it('skips runtime failure during Next.js static build phase', () => {
    const emptyBuildEnv = {
      NODE_ENV: 'production',
      NEXT_PHASE: 'phase-production-build',
    };
    const res = validateServerEnvOnStartup(emptyBuildEnv, { bypassCache: true });
    expect(res.valid).toBe(true);
  });
});
