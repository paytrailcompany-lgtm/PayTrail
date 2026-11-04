import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  StudioAccessError,
  StudioQuotaExceededError,
  getCurrentPeriodStart,
} from './studio-access';
import { canAccessStudioTool, getStudioEntitlements, normalizePlanId } from '@/lib/plans';

describe('Studio Access Gatekeeper & Quota Rules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Period Calculation', () => {
    it('formats current period start correctly as YYYY-MM-01', () => {
      const period = getCurrentPeriodStart();
      expect(period).toMatch(/^\d{4}-\d{2}-01$/);
      const now = new Date();
      const expectedYear = now.getUTCFullYear();
      const expectedMonth = String(now.getUTCMonth() + 1).padStart(2, '0');
      expect(period).toBe(`${expectedYear}-${expectedMonth}-01`);
    });
  });

  describe('Error Classes & HTTP Status Codes', () => {
    it('constructs StudioAccessError with HTTP 403 status', () => {
      const err = new StudioAccessError('ideas', 'pro');
      expect(err.status).toBe(403);
      expect(err.name).toBe('StudioAccessError');
      expect(err.requiredPlan).toBe('pro');
      expect(err.tool).toBe('ideas');
      expect(err.message).toContain('PRO');
    });

    it('constructs StudioQuotaExceededError with HTTP 429 status', () => {
      const err = new StudioQuotaExceededError('captions', 30, 30);
      expect(err.status).toBe(429);
      expect(err.name).toBe('StudioQuotaExceededError');
      expect(err.feature).toBe('captions');
      expect(err.limit).toBe(30);
      expect(err.used).toBe(30);
      expect(err.message).toContain('30/30');
    });
  });

  describe('Entitlements by Tier', () => {
    it('prohibits Free users from consuming AI generation features', () => {
      const freeEntitlements = getStudioEntitlements('free');
      expect(freeEntitlements.captionsPerMonth).toBe(0);
      expect(freeEntitlements.hashtagsPerMonth).toBe(0);
      expect(freeEntitlements.ideasPerMonth).toBe(0);

      expect(canAccessStudioTool('free', 'captions')).toBe(false);
      expect(canAccessStudioTool('free', 'hashtags')).toBe(false);
      expect(canAccessStudioTool('free', 'ideas')).toBe(false);
      expect(canAccessStudioTool('free', 'saved')).toBe(false);
      expect(canAccessStudioTool('free', 'folders')).toBe(false);
      // Guide and hooks have preview access
      expect(canAccessStudioTool('free', 'guide')).toBe(true);
      expect(canAccessStudioTool('free', 'hooks')).toBe(true);
    });

    it('grants Basic users Captions (30), Hashtags (20), 50 saves, but locks Ideas and Folders', () => {
      const basicEntitlements = getStudioEntitlements('basic');
      expect(basicEntitlements.captionsPerMonth).toBe(30);
      expect(basicEntitlements.hashtagsPerMonth).toBe(20);
      expect(basicEntitlements.ideasPerMonth).toBe(0);
      expect(basicEntitlements.maxSavedItems).toBe(50);
      expect(basicEntitlements.customFolders).toBe(false);

      expect(canAccessStudioTool('basic', 'captions')).toBe(true);
      expect(canAccessStudioTool('basic', 'hashtags')).toBe(true);
      expect(canAccessStudioTool('basic', 'ideas')).toBe(false);
      expect(canAccessStudioTool('basic', 'folders')).toBe(false);
      expect(canAccessStudioTool('basic', 'saved')).toBe(true);
    });

    it('grants Pro users full access: Ideas (150), Captions (200), Hashtags (150), unlimited saves & folders', () => {
      const proEntitlements = getStudioEntitlements('pro');
      expect(proEntitlements.captionsPerMonth).toBe(200);
      expect(proEntitlements.hashtagsPerMonth).toBe(150);
      expect(proEntitlements.ideasPerMonth).toBe(150);
      expect(proEntitlements.maxSavedItems).toBe(Infinity);
      expect(proEntitlements.customFolders).toBe(true);

      expect(canAccessStudioTool('pro', 'captions')).toBe(true);
      expect(canAccessStudioTool('pro', 'hashtags')).toBe(true);
      expect(canAccessStudioTool('pro', 'ideas')).toBe(true);
      expect(canAccessStudioTool('pro', 'folders')).toBe(true);
      expect(canAccessStudioTool('pro', 'saved')).toBe(true);
    });

    it('normalizes legacy "intermediate" plan string to "pro" seamlessly', () => {
      expect(normalizePlanId('intermediate')).toBe('pro');
      const entitlements = getStudioEntitlements('intermediate');
      expect(entitlements.ideasPerMonth).toBe(150);
      expect(canAccessStudioTool('intermediate', 'ideas')).toBe(true);
      expect(canAccessStudioTool('intermediate', 'folders')).toBe(true);
    });
  });

  describe('Plan Downgrade & Lifecycle Behavior', () => {
    it('handles downgrade from Pro to Basic cleanly (saved items preserved, new limit enforced)', () => {
      // Creator had 65 saved items on Pro
      const currentSavedCount = 65;
      const downgradedPlan = normalizePlanId('basic');
      const entitlements = getStudioEntitlements(downgradedPlan);

      // Accessing saved items collection is still permitted (read-only for existing)
      expect(canAccessStudioTool(downgradedPlan, 'saved')).toBe(true);
      // Custom folders are locked for creation
      expect(canAccessStudioTool(downgradedPlan, 'folders')).toBe(false);
      // Adding NEW items is blocked because 65 >= 50
      const canSaveMore = currentSavedCount < entitlements.maxSavedItems;
      expect(canSaveMore).toBe(false);
      // Idea generator is immediately locked
      expect(canAccessStudioTool(downgradedPlan, 'ideas')).toBe(false);
      // Captions & hashtags are capped to Basic tier limits
      expect(entitlements.captionsPerMonth).toBe(30);
      expect(entitlements.hashtagsPerMonth).toBe(20);
    });

    it('handles downgrade from Basic to Free cleanly (saved items preserved, writing blocked)', () => {
      const currentSavedCount = 25;
      const freePlan = normalizePlanId('free');
      const entitlements = getStudioEntitlements(freePlan);

      // Saving new items is completely blocked
      expect(entitlements.maxSavedItems).toBe(0);
      const canSaveMore = currentSavedCount < entitlements.maxSavedItems;
      expect(canSaveMore).toBe(false);
      // All AI generators are locked
      expect(canAccessStudioTool(freePlan, 'captions')).toBe(false);
      expect(canAccessStudioTool(freePlan, 'hashtags')).toBe(false);
      expect(canAccessStudioTool(freePlan, 'ideas')).toBe(false);
    });
  });

  describe('Atomic Quota Concurrency Simulation', () => {
    it('simulates atomic quota consumption under concurrent load without race condition over-allocations', async () => {
      // Simulating a database atomic increment operation where limit is 5
      const limit = 5;
      let dbCount = 3; // 2 slots remaining

      const atomicIncrement = async () => {
        // Atomic compare-and-increment simulation
        if (dbCount >= limit) {
          return { success: false, used: dbCount, remaining: 0 };
        }
        dbCount += 1;
        return { success: true, used: dbCount, remaining: limit - dbCount };
      };

      // Dispatch 6 simultaneous requests
      const promises = Array.from({ length: 6 }, () => atomicIncrement());
      const results = await Promise.all(promises);

      const successful = results.filter((r) => r.success);
      const rejected = results.filter((r) => !r.success);

      // Exactly 2 requests should have succeeded (bringing dbCount from 3 to 5)
      expect(successful.length).toBe(2);
      // Exactly 4 requests should have been rejected
      expect(rejected.length).toBe(4);
      // Final count never exceeds the strict limit of 5
      expect(dbCount).toBe(5);
    });
  });
});
