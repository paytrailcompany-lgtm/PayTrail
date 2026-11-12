import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { verifyTurnstileToken, isTurnstileConfigured } from './turnstile';

describe('Turnstile Bot Protection Helper', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('detects unconfigured Turnstile when dummy test keys are used', () => {
    process.env.TURNSTILE_SECRET_KEY = '1x0000000000000000000000000000000AA';
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = '1x00000000000000000000AA';
    expect(isTurnstileConfigured()).toBe(false);
  });

  it('rejects empty or whitespace-only tokens', async () => {
    const res = await verifyTurnstileToken('');
    expect(res.success).toBe(false);
    expect(res.errorCodes).toContain('missing-input-response');
  });

  it('approves test bypass token ONLY in non-production environments', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
    expect((await verifyTurnstileToken('test_turnstile_pass')).success).toBe(true);
    expect((await verifyTurnstileToken('XXXX.DUMMY.TOKEN')).success).toBe(true);
  });

  it('BLOCKS test bypass tokens, missing secrets, and dummy keys in NODE_ENV=production', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.TURNSTILE_SECRET_KEY = '0x4AAAAAAreal_secret_key_for_prod';

    const bypassRes = await verifyTurnstileToken('test_turnstile_pass');
    expect(bypassRes.success).toBe(false);
    expect(bypassRes.errorCodes).toContain('invalid-input-response');

    const dummyRes = await verifyTurnstileToken('XXXX.DUMMY.TOKEN');
    expect(dummyRes.success).toBe(false);

    delete process.env.TURNSTILE_SECRET_KEY;
    const missingSecretRes = await verifyTurnstileToken('real_cf_response_token');
    expect(missingSecretRes.success).toBe(false);
    expect(missingSecretRes.errorCodes).toContain('missing-input-secret');

    process.env.TURNSTILE_SECRET_KEY = '1x0000000000000000000000000000000AA';
    const dummySecretRes = await verifyTurnstileToken('real_cf_response_token');
    expect(dummySecretRes.success).toBe(false);
    expect(dummySecretRes.errorCodes).toContain('missing-input-secret');
  });
});
