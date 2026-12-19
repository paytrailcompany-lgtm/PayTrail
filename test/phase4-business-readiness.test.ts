import { describe, it, expect } from 'vitest';
import {
  buildAnalyticsEvent,
  sanitizeAnalyticsProperties,
  trackFunnelEvent,
} from '@/lib/analytics';
import {
  AGENCY_PLAN_ENABLED,
  getWhatsAppQuotaStatus,
} from '@/lib/quota-helpers';
import {
  checkGstRegistrationThreshold,
  npsFeedbackSchema,
} from '@/lib/tools/gst-threshold';

describe('Phase 4: Business Readiness', () => {
  it('drops analytics events when consent is not granted and strips PII properties', () => {
    expect(
      buildAnalyticsEvent({ event: 'signup', consentGranted: false })
    ).toBeNull();
    expect(trackFunnelEvent({ event: 'visit', consentGranted: false })).toBe(false);

    const sanitized = sanitizeAnalyticsProperties({
      plan: 'basic',
      email: 'creator@example.com',
      pan: 'ABCDE1234F',
      gstin: '27AAAAA0000A1Z5',
      account_number: '1234567890',
      billing: 'monthly',
    });
    expect(sanitized).toEqual({ plan: 'basic', billing: 'monthly' });
    expect(
      trackFunnelEvent({
        event: 'paid_plan',
        consentGranted: true,
        properties: { plan: 'basic' },
      })
    ).toBe(true);
  });

  it('keeps Agency plan behind a disabled feature flag and flags 80% WhatsApp quota nudges', () => {
    expect(AGENCY_PLAN_ENABLED).toBe(false);

    const ok = getWhatsAppQuotaStatus(10, 20);
    expect(ok.percentUsed).toBe(50);
    expect(ok.shouldShowUpgradeNudge).toBe(false);
    expect(ok.isExhausted).toBe(false);

    const nudge = getWhatsAppQuotaStatus(16, 20);
    expect(nudge.percentUsed).toBe(80);
    expect(nudge.shouldShowUpgradeNudge).toBe(true);
    expect(nudge.isExhausted).toBe(false);

    const exhausted = getWhatsAppQuotaStatus(20, 20);
    expect(exhausted.remaining).toBe(0);
    expect(exhausted.isExhausted).toBe(true);
    expect(exhausted.shouldShowUpgradeNudge).toBe(true);
  });

  it('checks GST service registration thresholds accurately (standard vs special-category)', () => {
    expect(
      checkGstRegistrationThreshold({ annualTurnoverINR: 1000000 }).status
    ).toBe('below');
    expect(
      checkGstRegistrationThreshold({ annualTurnoverINR: 1700000 }).status
    ).toBe('approaching');
    expect(
      checkGstRegistrationThreshold({ annualTurnoverINR: 2100000 }).status
    ).toBe('above');
    expect(
      checkGstRegistrationThreshold({
        annualTurnoverINR: 1050000,
        isSpecialCategoryState: true,
      }).status
    ).toBe('above');
  });

  it('validates NPS and cancel-reason feedback payloads', () => {
    expect(
      npsFeedbackSchema.safeParse({
        score: 9,
        wouldMissMost: 'Automated WhatsApp reminders',
      }).success
    ).toBe(true);
    expect(npsFeedbackSchema.safeParse({ score: 11 }).success).toBe(false);
  });
});
