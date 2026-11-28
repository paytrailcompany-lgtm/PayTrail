import { describe, it, expect } from 'vitest';
import { hashIpForAudit, computePolicyContentHash } from '@/lib/dpdp/hashing';
import { signupSchema } from '@/lib/validations/auth';
import { getPrivacyNotice, getAllNoticeLocales } from '@/lib/dpdp/notices/registry';
import { CONSENT_PURPOSES } from '@/lib/dpdp/types';

describe('DPDP Phase 1: Privacy-Preserving IP Hashing', () => {
  it('hashes raw IPv4 deterministically using HMAC-SHA256 with pepper', () => {
    const rawIp = '103.21.124.50';
    const hash1 = hashIpForAudit(rawIp);
    const hash2 = hashIpForAudit(rawIp);

    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[0-9a-f]{64}$/);
    expect(hash1).not.toContain(rawIp);
  });

  it('hashes IPv6 addresses safely without leaking raw hex octets', () => {
    const rawIpv6 = '2405:201:6807:a0cd:4921:9f2d:20e8:6022';
    const hash = hashIpForAudit(rawIpv6);

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain('2405:201');
  });

  it('handles empty, null, or unknown IP gracefully', () => {
    expect(hashIpForAudit(null)).toBe('ip_unknown');
    expect(hashIpForAudit(undefined)).toBe('ip_unknown');
    expect(hashIpForAudit('')).toBe('ip_unknown');
    expect(hashIpForAudit('unknown')).toBe('ip_unknown');
  });

  it('strips comma-separated proxies from x-forwarded-for before hashing', () => {
    const headerValue = '203.0.113.195, 70.41.3.18, 150.172.238.178';
    const singleIp = '203.0.113.195';

    expect(hashIpForAudit(headerValue)).toBe(hashIpForAudit(singleIp));
  });
});

describe('DPDP Phase 1: Signup Validation & Age Gating (Section 9 & Section 5/6)', () => {
  const baseValid = {
    fullName: 'Rohan Sharma',
    businessName: 'Rohan Studio',
    email: 'rohan@example.com',
    password: 'Password123!',
  };

  it('fails validation when 18+ age checkbox is missing or unchecked', () => {
    const result = signupSchema.safeParse({
      ...baseValid,
      acceptTermsAndPrivacy: 'on',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.isAdult?.[0]).toMatch(/18 years of age/i);
    }
  });

  it('fails validation when Terms & Privacy Notice checkbox is missing or unchecked', () => {
    const result = signupSchema.safeParse({
      ...baseValid,
      isAdult: 'on',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.acceptTermsAndPrivacy?.[0]).toMatch(/accept.*terms.*privacy/i);
    }
  });

  it('succeeds validation when both mandatory checkboxes are affirmative', () => {
    const result = signupSchema.safeParse({
      ...baseValid,
      isAdult: 'on',
      acceptTermsAndPrivacy: 'on',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.isAdult).toBe(true);
      expect(result.data.acceptTermsAndPrivacy).toBe(true);
      // Optional consents must default to false (never pre-ticked)
      expect(result.data.optInMarketing).toBe(false);
      expect(result.data.optInWhatsApp).toBe(false);
    }
  });

  it('correctly captures optional consents when explicitly selected by user', () => {
    const result = signupSchema.safeParse({
      ...baseValid,
      isAdult: 'on',
      acceptTermsAndPrivacy: 'on',
      optInMarketing: 'on',
      optInWhatsApp: 'on',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.optInMarketing).toBe(true);
      expect(result.data.optInWhatsApp).toBe(true);
    }
  });
});

describe('DPDP Phase 1: Multilingual Notice Registry (Section 5(3))', () => {
  it('loads English notice with all statutory plain-language summary elements', () => {
    const notice = getPrivacyNotice('en');

    expect(notice.locale).toBe('en');
    expect(notice.version).toBe('1.0.0');
    expect(notice.requiresReview).toBe(false);
    expect(notice.plainSummary.items.length).toBeGreaterThanOrEqual(5);

    const headings = notice.plainSummary.items.map((i) => i.heading);
    expect(headings).toContain('What We Collect');
    expect(headings).toContain('Why We Collect It');
    expect(headings).toContain('Who We Share With (Sub-Processors)');
    expect(headings).toContain('Your Rights & Control');
    expect(headings).toContain('Grievance Redressal');
  });

  it('loads Hindi notice with native review warning banner', () => {
    const notice = getPrivacyNotice('hi');

    expect(notice.locale).toBe('hi');
    expect(notice.requiresReview).toBe(true);
    expect(notice.reviewBannerText).toMatch(/DRAFT: Requires Legal & Native Review/i);
    expect(notice.plainSummary.items.length).toBeGreaterThanOrEqual(5);
  });

  it('loads Hinglish notice with colloquial review banner', () => {
    const notice = getPrivacyNotice('hinglish');

    expect(notice.locale).toBe('hinglish');
    expect(notice.requiresReview).toBe(true);
    expect(notice.plainSummary.items.length).toBeGreaterThanOrEqual(5);
  });

  it('falls back to English when an unsupported language code is passed', () => {
    const notice = getPrivacyNotice('fr');
    expect(notice.locale).toBe('en');
  });

  it('lists all available locales with review flags', () => {
    const locales = getAllNoticeLocales();
    expect(locales.length).toBe(3);
    expect(locales.find((l) => l.code === 'hi')?.requiresReview).toBe(true);
  });
});

describe('DPDP Phase 1: Unbundled Consent Purposes Configuration', () => {
  it('enforces that core_service is required and cannot be toggled off', () => {
    expect(CONSENT_PURPOSES.core_service.isRequired).toBe(true);
    expect(CONSENT_PURPOSES.core_service.defaultState).toBe(true);
  });

  it('enforces that marketing_emails and whatsapp_notifications are strictly optional and unbundled', () => {
    expect(CONSENT_PURPOSES.marketing_emails.isRequired).toBe(false);
    expect(CONSENT_PURPOSES.marketing_emails.defaultState).toBe(false);

    expect(CONSENT_PURPOSES.whatsapp_notifications.isRequired).toBe(false);
    expect(CONSENT_PURPOSES.whatsapp_notifications.defaultState).toBe(false);
  });

  it('computes content hashes for policy integrity checking', () => {
    const hash1 = computePolicyContentHash('Sample Policy Content');
    const hash2 = computePolicyContentHash('Sample Policy Content');
    const hash3 = computePolicyContentHash('Different Content');

    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hash3);
    expect(hash1).toMatch(/^[0-9a-f]{64}$/);
  });
});
