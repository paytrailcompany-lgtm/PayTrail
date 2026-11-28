import { NextResponse, type NextRequest } from 'next/server';
import { runScheduledErasureCycle } from '@/lib/dpdp/erasure-engine';
import { constantTimeCompare } from '@/lib/security/constant-time';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/**
 * Scheduled Cron Worker for PayTrail DPDP Automated Erasure & Retention Maintenance
 * Invoked daily by Vercel Cron or external scheduler.
 */
export async function GET(request: NextRequest) {
  return handleCronRun(request);
}

export async function POST(request: NextRequest) {
  return handleCronRun(request);
}

async function handleCronRun(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('Authorization');

  // Verify Bearer token - FAIL CLOSED: reject immediately if CRON_SECRET is not set or token mismatch
  if (!cronSecret || !constantTimeCompare(authHeader || '', `Bearer ${cronSecret}`)) {
    return NextResponse.json(
      { error: 'Unauthorized: Missing or invalid cron authentication secret' },
      { status: 401 }
    );
  }

  try {
    const metrics = await runScheduledErasureCycle();
    logger.info('[DPDP Erasure Cron Run Completed]', metrics);
    return NextResponse.json({
      success: true,
      metrics,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown erasure cycle error';
    logger.error('[DPDP Erasure Cron Failure]', { error: message });
    return NextResponse.json(
      { error: 'Erasure maintenance cycle failed', details: message },
      { status: 500 }
    );
  }
}
