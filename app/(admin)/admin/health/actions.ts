'use server';

import { getVerifiedAdminContext } from '@/lib/security/admin-guard';
import { createServiceClient } from '@/lib/supabase/service';
import { getRateLimiterHealth, type RateLimiterHealth } from '@/lib/security/ratelimit';

export interface SystemHealthData {
  dbStatus: 'operational' | 'degraded' | 'outage';
  dbLatency: number;
  authStatus: 'operational' | 'degraded';
  resendStatus: 'operational' | 'not_configured';
  whatsappStatus: 'operational' | 'not_configured';
  redisStatus: 'operational' | 'fallback_memory' | 'outage';
  redisLatencyText: string;
  rateLimiterHealth: RateLimiterHealth;
  heapUsedMB: number;
  rssMB: number;
}

export async function getSystemHealthMetrics(): Promise<SystemHealthData> {
  await getVerifiedAdminContext();
  const supabase = createServiceClient();

  const start = Date.now();
  let dbStatus: 'operational' | 'degraded' | 'outage' = 'operational';
  let dbLatency = 0;

  try {
    const { error } = await supabase.from('owner_identity').select('is_singleton').single();
    dbLatency = Date.now() - start;
    if (error && error.code !== 'PGRST116') {
      dbStatus = 'degraded';
    }
  } catch {
    dbStatus = 'outage';
  }

  let authStatus: 'operational' | 'degraded' = 'operational';
  try {
    const { error } = await supabase.auth.getSession();
    if (error) authStatus = 'degraded';
  } catch {
    authStatus = 'degraded';
  }

  const hasResend = Boolean(process.env.RESEND_API_KEY && !process.env.RESEND_API_KEY.includes('placeholder'));
  const resendStatus: 'operational' | 'not_configured' = hasResend ? 'operational' : 'not_configured';

  const hasWhatsApp = Boolean(
    (process.env.WHATSAPP_ACCESS_TOKEN || process.env.META_ACCESS_TOKEN) &&
      process.env.WHATSAPP_PHONE_NUMBER_ID
  );
  const whatsappStatus: 'operational' | 'not_configured' = hasWhatsApp ? 'operational' : 'not_configured';

  const rateLimiterHealth = getRateLimiterHealth();
  const redisStatus: 'operational' | 'fallback_memory' | 'outage' =
    rateLimiterHealth.status === 'operational'
      ? 'operational'
      : rateLimiterHealth.isFailClosedActive
      ? 'outage'
      : 'fallback_memory';

  const redisLatencyText = rateLimiterHealth.isConfigured
    ? `Connected (${rateLimiterHealth.host})`
    : rateLimiterHealth.isFailClosedActive
    ? 'FAIL-CLOSED (Missing Upstash in Prod)'
    : rateLimiterHealth.isProduction
    ? 'In-Memory Fallback (Production)'
    : 'In-Memory Fallback (Dev Only)';

  const memoryUsage = process.memoryUsage();
  const heapUsedMB = Math.round(memoryUsage.heapUsed / 1024 / 1024);
  const rssMB = Math.round(memoryUsage.rss / 1024 / 1024);

  return {
    dbStatus,
    dbLatency,
    authStatus,
    resendStatus,
    whatsappStatus,
    redisStatus,
    redisLatencyText,
    rateLimiterHealth,
    heapUsedMB,
    rssMB,
  };
}
