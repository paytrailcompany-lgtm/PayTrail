import { describe, it, expect, vi } from 'vitest';
import { verifyTurnstileToken, isTurnstileConfigured } from './turnstile';

describe('Turnstile Bot Protection Helper', () => {
  it('detects unconfigured Turnstile when dummy test keys are used', () => {
    expect(isTurnstileConfigured()).toBe(false);
  });

  it('rejects empty or whitespace-only tokens', async () => {
    const res = await verifyTurnstileToken('');
    expect(res.success).toBe(false);
    expect(res.errorCodes).toContain('missing-input-response');
  });

  it('approves test bypass token in test environment', async () => {
    const res = await verifyTurnstileToken('test_turnstile_pass');
    expect(res.success).toBe(true);
  });

  it('approves Cloudflare dummy test tokens', async () => {
    const res = await verifyTurnstileToken('XXXX.DUMMY.TOKEN');
    expect(res.success).toBe(true);
  });
});
