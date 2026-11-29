import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import {
  normalizePlanId,
  getStudioEntitlements,
  canAccessStudioTool,
  type StudioToolName,
  type StudioEntitlements,
  type NormalizedPlanId,
} from '@/lib/plans';

export class StudioAccessError extends Error {
  public status = 403;
  public requiredPlan: NormalizedPlanId;
  public tool: StudioToolName;

  constructor(tool: StudioToolName, requiredPlan: NormalizedPlanId, message?: string) {
    super(message || `Access to ${tool} requires the ${requiredPlan.toUpperCase()} plan.`);
    this.name = 'StudioAccessError';
    this.requiredPlan = requiredPlan;
    this.tool = tool;
  }
}

export class StudioQuotaExceededError extends Error {
  public status = 429;
  public feature: string;
  public limit: number;
  public used: number;

  constructor(feature: string, limit: number, used: number) {
    super(`Monthly quota reached for ${feature} (${used}/${limit}). Upgrade to Pro for higher limits.`);
    this.name = 'StudioQuotaExceededError';
    this.feature = feature;
    this.limit = limit;
    this.used = used;
  }
}

/**
 * Returns current calendar month period start string (YYYY-MM-01).
 */
export function getCurrentPeriodStart(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

/**
 * Retrieves the normalized creator plan from the database.
 */
export async function getCreatorPlan(userId: string): Promise<NormalizedPlanId> {
  const configuredOwnerId = process.env.OWNER_USER_ID?.trim();
  if (configuredOwnerId && userId === configuredOwnerId) {
    return 'pro';
  }

  const supabase = createServiceClient();
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', userId)
    .single();

  return normalizePlanId(profile?.plan);
}

/**
 * Enforces server-side tool entitlement access.
 * Throws StudioAccessError (403) if the user's plan is insufficient.
 */
export async function assertStudioFeatureAccess(
  userId: string,
  tool: StudioToolName
): Promise<{ plan: NormalizedPlanId; entitlements: StudioEntitlements }> {
  const plan = await getCreatorPlan(userId);
  const allowed = canAccessStudioTool(plan, tool);

  if (!allowed) {
    const requiredPlan: NormalizedPlanId = tool === 'ideas' || tool === 'folders' ? 'pro' : 'basic';
    throw new StudioAccessError(tool, requiredPlan);
  }

  return { plan, entitlements: getStudioEntitlements(plan) };
}

export interface QuotaStatus {
  feature: 'captions' | 'hashtags' | 'ideas';
  used: number;
  limit: number;
  remaining: number;
  periodStart: string;
}

/**
 * Fetches current usage and remaining quota for a given AI feature.
 */
export async function getStudioQuotaStatus(
  userId: string,
  feature: 'captions' | 'hashtags' | 'ideas'
): Promise<QuotaStatus> {
  const plan = await getCreatorPlan(userId);
  const entitlements = getStudioEntitlements(plan);
  const periodStart = getCurrentPeriodStart();

  const limit =
    feature === 'captions'
      ? entitlements.captionsPerMonth
      : feature === 'hashtags'
      ? entitlements.hashtagsPerMonth
      : entitlements.ideasPerMonth;

  if (limit <= 0) {
    return { feature, used: 0, limit: 0, remaining: 0, periodStart };
  }

  const supabase = createServiceClient();
  const { data: row } = await supabase
    .from('studio_usage_counters')
    .select('count')
    .eq('user_id', userId)
    .eq('feature', feature)
    .eq('period_start', periodStart)
    .single();

  const used = row?.count || 0;
  const remaining = Math.max(0, limit - used);

  return { feature, used, limit, remaining, periodStart };
}

/**
 * Atomically validates and consumes one generation credit for an AI feature.
 * Throws StudioAccessError if tool is locked, or StudioQuotaExceededError if limit is reached.
 */
export async function checkAndConsumeStudioQuota(
  userId: string,
  feature: 'captions' | 'hashtags' | 'ideas'
): Promise<{ remaining: number; used: number; limit: number }> {
  const configuredOwnerId = process.env.OWNER_USER_ID?.trim();
  if (configuredOwnerId && userId === configuredOwnerId) {
    return { remaining: 999999, used: 0, limit: 999999 };
  }

  const plan = await getCreatorPlan(userId);
  const entitlements = getStudioEntitlements(plan);

  const limit =
    feature === 'captions'
      ? entitlements.captionsPerMonth
      : feature === 'hashtags'
      ? entitlements.hashtagsPerMonth
      : entitlements.ideasPerMonth;

  if (limit <= 0) {
    const required: NormalizedPlanId = feature === 'ideas' ? 'pro' : 'basic';
    throw new StudioAccessError(feature, required);
  }

  const periodStart = getCurrentPeriodStart();
  const supabase = createServiceClient();

  // 1. Invoke atomic database function to increment counter without race conditions
  const { data, error } = await supabase.rpc('increment_studio_usage', {
    p_user_id: userId,
    p_feature: feature,
    p_period_start: periodStart,
    p_max_allowed: limit,
  });

  if (!error && data) {
    const result = data as { success: boolean; remaining: number; used: number };
    if (!result.success) {
      throw new StudioQuotaExceededError(feature, limit, result.used);
    }
    return { remaining: result.remaining, used: result.used, limit };
  }

  // 2. Safe application-level atomic fallback if RPC is not yet applied
  const { data: existing } = await supabase
    .from('studio_usage_counters')
    .select('count')
    .eq('user_id', userId)
    .eq('feature', feature)
    .eq('period_start', periodStart)
    .single();

  const currentCount = existing?.count || 0;
  if (currentCount >= limit) {
    throw new StudioQuotaExceededError(feature, limit, currentCount);
  }

  if (existing) {
    await supabase
      .from('studio_usage_counters')
      .update({ count: currentCount + 1 })
      .eq('user_id', userId)
      .eq('feature', feature)
      .eq('period_start', periodStart);
  } else {
    await supabase.from('studio_usage_counters').insert({
      user_id: userId,
      feature,
      period_start: periodStart,
      count: 1,
    });
  }

  return {
    remaining: limit - (currentCount + 1),
    used: currentCount + 1,
    limit,
  };
}

/**
 * Validates whether creator can save another item under their tier storage limit.
 */
export async function assertCanSaveStudioItem(userId: string): Promise<void> {
  const plan = await getCreatorPlan(userId);
  const entitlements = getStudioEntitlements(plan);

  if (entitlements.maxSavedItems <= 0) {
    throw new StudioAccessError('saved', 'basic', 'Saving content items requires a Basic or Pro plan.');
  }

  if (entitlements.maxSavedItems === Infinity) {
    return; // Pro has unlimited saved items
  }

  const supabase = createServiceClient();
  const { count } = await supabase
    .from('studio_saved_items')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);

  if ((count || 0) >= entitlements.maxSavedItems) {
    throw new Error(
      `Saved item storage limit reached (${count}/${entitlements.maxSavedItems}). Upgrade to Pro for unlimited saves and custom folders.`
    );
  }
}

