import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import { verifyRazorpaySignature, verifyWhatsAppSignature } from './webhooks';

describe('Webhook Signature Verification & Hardening', () => {
  const secret = 'rzp_test_secret_key_12345';
  const payload = JSON.stringify({
    entity: 'event',
    account_id: 'acc_123',
    event: 'payment.captured',
    payload: { payment: { entity: { id: 'pay_987654321', amount: 50000 } } },
  });

  it('validates authentic Razorpay webhook signatures', () => {
    const validSignature = crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    const isValid = verifyRazorpaySignature(payload, validSignature, secret);
    expect(isValid).toBe(true);
  });

  it('rejects tampered or forged Razorpay signatures', () => {
    const forgedSignature = 'a'.repeat(64);
    const isValid = verifyRazorpaySignature(payload, forgedSignature, secret);
    expect(isValid).toBe(false);
  });

  it('rejects modified payloads with original signature (payload tampering)', () => {
    const originalSig = crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    const tamperedPayload = payload.replace('50000', '100000');
    const isValid = verifyRazorpaySignature(tamperedPayload, originalSig, secret);
    expect(isValid).toBe(false);
  });

  it('validates authentic WhatsApp Cloud API signatures with sha256= prefix', () => {
    const metaAppSecret = 'meta_secret_abcdef123456';
    const waPayload = JSON.stringify({
      object: 'whatsapp_business_account',
      entry: [{ id: 'wa_123', changes: [] }],
    });

    const hash = crypto.createHmac('sha256', metaAppSecret).update(waPayload).digest('hex');
    const signatureHeader = `sha256=${hash}`;

    const isValid = verifyWhatsAppSignature(waPayload, signatureHeader, metaAppSecret);
    expect(isValid).toBe(true);
  });

  it('rejects missing or empty secrets/signatures', () => {
    expect(verifyRazorpaySignature(payload, null, secret)).toBe(false);
    expect(verifyRazorpaySignature(payload, 'sig', '')).toBe(false);
    expect(verifyWhatsAppSignature(payload, '', 'secret')).toBe(false);
  });
});

