import { describe, it, expect } from 'vitest';
import {
  PRICING_PLANS,
  PRICING_CONFIG,
  COMPARISON_TABLE,
  normalizePlanId,
  getStudioEntitlements,
  canAccessStudioTool,
  canAccessWhatsAppBusinessReminders,
  calculateSubscriptionPrice,
} from './plans';

describe('Pricing Plans & Viral Studio Entitlements', () => {
  it('defines all core plans (free, basic, pro) and aliases intermediate to pro', () => {
    expect(PRICING_PLANS.free).toBeDefined();
    expect(PRICING_PLANS.basic).toBeDefined();
    expect(PRICING_PLANS.pro).toBeDefined();
    expect(PRICING_PLANS.intermediate).toBeDefined();
    expect(PRICING_PLANS.intermediate.id).toBe('pro');
  });

  it('correctly normalizes plan identifiers including legacy values', () => {
    expect(normalizePlanId('free')).toBe('free');
    expect(normalizePlanId('basic')).toBe('basic');
    expect(normalizePlanId('pro')).toBe('pro');
    expect(normalizePlanId('intermediate')).toBe('pro');
    expect(normalizePlanId('INTERMEDIATE')).toBe('pro');
    expect(normalizePlanId(null)).toBe('free');
    expect(normalizePlanId(undefined)).toBe('free');
    expect(normalizePlanId('unknown_tier')).toBe('free');
  });

  it('marks basic (middle plan) as the popular plan', () => {
    expect(PRICING_PLANS.basic.popular).toBe(true);
    expect(PRICING_PLANS.pro.popular).toBe(false);
  });

  it('provides approx 2 months free discount on yearly billing', () => {
    const basicYearlySavings =
      PRICING_PLANS.basic.priceMonthlyINR * 12 - PRICING_PLANS.basic.priceYearlyINR;
    expect(basicYearlySavings).toBeGreaterThan(500);

    const proSavings =
      PRICING_PLANS.pro.priceMonthlyINR * 12 - PRICING_PLANS.pro.priceYearlyINR;
    expect(proSavings).toBeGreaterThan(1000);
  });

  it('calculates subscription prices with 18% GST correctly', () => {
    const basicMonthly = calculateSubscriptionPrice('basic', 'monthly');
    expect(basicMonthly.basePriceINR).toBe(399);
    expect(basicMonthly.gstRatePercent).toBe(18);
    expect(basicMonthly.gstAmountINR).toBe(Math.round((399 * 18) / 100)); // 72
    expect(basicMonthly.totalAmountINR).toBe(399 + 72); // 471

    const proYearly = calculateSubscriptionPrice('pro', 'yearly');
    expect(proYearly.basePriceINR).toBe(7990);
    expect(proYearly.gstAmountINR).toBe(Math.round((7990 * 18) / 100)); // 1438
    expect(proYearly.totalAmountINR).toBe(7990 + 1438); // 9428
  });

  describe('Viral Studio Entitlement Rules', () => {
    it('enforces Free tier restrictions (locked tools, sample preview only)', () => {
      const free = getStudioEntitlements('free');
      expect(free.guideAccess).toBe('preview');
      expect(free.hooksAccess).toBe('sample');
      expect(free.captionsPerMonth).toBe(0);
      expect(free.hashtagsPerMonth).toBe(0);
      expect(free.ideasPerMonth).toBe(0);
      expect(free.maxSavedItems).toBe(0);
      expect(free.customFolders).toBe(false);

      expect(canAccessStudioTool('free', 'guide')).toBe(true);
      expect(canAccessStudioTool('free', 'hooks')).toBe(true);
      expect(canAccessStudioTool('free', 'ideas')).toBe(false);
      expect(canAccessStudioTool('free', 'captions')).toBe(false);
      expect(canAccessStudioTool('free', 'hashtags')).toBe(false);
      expect(canAccessStudioTool('free', 'saved')).toBe(false);
      expect(canAccessStudioTool('free', 'folders')).toBe(false);
    });

    it('enforces Basic tier entitlements (core guides, 15 captions, 10 hashtags, 25 saved, ideas locked)', () => {
      const basic = getStudioEntitlements('basic');
      expect(basic.guideAccess).toBe('core');
      expect(basic.hooksAccess).toBe('core');
      expect(basic.captionsPerMonth).toBe(15);
      expect(basic.hashtagsPerMonth).toBe(10);
      expect(basic.ideasPerMonth).toBe(0);
      expect(basic.maxSavedItems).toBe(25);
      expect(basic.customFolders).toBe(false);

      expect(canAccessStudioTool('basic', 'captions')).toBe(true);
      expect(canAccessStudioTool('basic', 'hashtags')).toBe(true);
      expect(canAccessStudioTool('basic', 'saved')).toBe(true);
      expect(canAccessStudioTool('basic', 'ideas')).toBe(false); // Locked for basic
      expect(canAccessStudioTool('basic', 'folders')).toBe(false);
    });

    it('enforces Pro tier entitlements (full guides, 200 captions, 150 hashtags, 150 ideas, unlimited saves & folders)', () => {
      const pro = getStudioEntitlements('pro');
      expect(pro.guideAccess).toBe('all');
      expect(pro.hooksAccess).toBe('all');
      expect(pro.captionsPerMonth).toBe(200);
      expect(pro.hashtagsPerMonth).toBe(150);
      expect(pro.ideasPerMonth).toBe(150);
      expect(pro.maxSavedItems).toBe(Infinity);
      expect(pro.customFolders).toBe(true);
      expect(pro.earlyAccessTools).toBe(true);

      expect(canAccessStudioTool('pro', 'ideas')).toBe(true);
      expect(canAccessStudioTool('pro', 'captions')).toBe(true);
      expect(canAccessStudioTool('pro', 'hashtags')).toBe(true);
      expect(canAccessStudioTool('pro', 'saved')).toBe(true);
      expect(canAccessStudioTool('pro', 'folders')).toBe(true);

      // Verify legacy string 'intermediate' yields identical Pro entitlements
      const intermediate = getStudioEntitlements('intermediate');
      expect(intermediate).toEqual(pro);
    });
  });

  it('enables free public tools across all tiers', () => {
    expect(PRICING_PLANS.free.limits.publicTools).toBe(true);
    expect(PRICING_PLANS.basic.limits.publicTools).toBe(true);
    expect(PRICING_PLANS.pro.limits.publicTools).toBe(true);
  });

  it('configures Get Paid Link Page entitlements (custom branding on paid tiers)', () => {
    expect(PRICING_PLANS.free.limits.getPaidPage.enabled).toBe(true);
    expect(PRICING_PLANS.free.limits.getPaidPage.customBranding).toBe(false);

    expect(PRICING_PLANS.basic.limits.getPaidPage.enabled).toBe(true);
    expect(PRICING_PLANS.basic.limits.getPaidPage.customBranding).toBe(true);

    expect(PRICING_PLANS.pro.limits.getPaidPage.enabled).toBe(true);
    expect(PRICING_PLANS.pro.limits.getPaidPage.customBranding).toBe(true);
  });

  it('configures WhatsApp Voice-Note deal logging quotas by plan tier', () => {
    expect(PRICING_PLANS.free.limits.whatsappVoiceDealsPerMonth).toBe(0);
    expect(PRICING_PLANS.basic.limits.whatsappVoiceDealsPerMonth).toBe(10);
    expect(PRICING_PLANS.pro.limits.whatsappVoiceDealsPerMonth).toBe(60);
  });

  it('enforces active deals and monthly invoice limits per plan', () => {
    expect(PRICING_PLANS.free.limits.activeDeals).toBe(5);
    expect(PRICING_PLANS.free.limits.invoicesPerMonth).toBe(3);

    expect(PRICING_PLANS.basic.limits.activeDeals).toBe(25);
    expect(PRICING_PLANS.basic.limits.invoicesPerMonth).toBe(15);

    expect(PRICING_PLANS.pro.limits.activeDeals).toBe('unlimited');
    expect(PRICING_PLANS.pro.limits.invoicesPerMonth).toBe('unlimited');
  });

  it('enables PWA installability and creator localization across all plans', () => {
    expect(PRICING_PLANS.free.limits.pwaAndLocalization).toBe(true);
    expect(PRICING_PLANS.basic.limits.pwaAndLocalization).toBe(true);
    expect(PRICING_PLANS.pro.limits.pwaAndLocalization).toBe(true);
  });

  it('enables secure tokenized Brand Approval Portal across all plans', () => {
    expect(PRICING_PLANS.free.limits.brandApprovalPortal).toBe(true);
    expect(PRICING_PLANS.basic.limits.brandApprovalPortal).toBe(true);
    expect(PRICING_PLANS.pro.limits.brandApprovalPortal).toBe(true);
  });

  it('configures WhatsApp Business reminder automation tiers and quotas', () => {
    expect(PRICING_PLANS.free.limits.whatsappBusinessReminders.enabled).toBe(false);
    expect(PRICING_PLANS.free.limits.whatsappBusinessReminders.monthlyLimit).toBe(0);
    expect(canAccessWhatsAppBusinessReminders('free')).toBe(false);

    expect(PRICING_PLANS.basic.limits.whatsappBusinessReminders.enabled).toBe(true);
    expect(PRICING_PLANS.basic.limits.whatsappBusinessReminders.monthlyLimit).toBe(20);
    expect(canAccessWhatsAppBusinessReminders('basic')).toBe(true);

    expect(PRICING_PLANS.pro.limits.whatsappBusinessReminders.enabled).toBe(true);
    expect(PRICING_PLANS.pro.limits.whatsappBusinessReminders.monthlyLimit).toBe(300);
    expect(canAccessWhatsAppBusinessReminders('pro')).toBe(true);
    expect(canAccessWhatsAppBusinessReminders('intermediate')).toBe(true);
    expect(canAccessWhatsAppBusinessReminders(null)).toBe(false);
  });

  it('has valid comparison categories including Viral Content Studio', () => {
    expect(COMPARISON_TABLE.length).toBeGreaterThan(3);
    const studioCat = COMPARISON_TABLE.find((c) => c.category === 'Viral Content Studio');
    expect(studioCat).toBeDefined();
  });
});
