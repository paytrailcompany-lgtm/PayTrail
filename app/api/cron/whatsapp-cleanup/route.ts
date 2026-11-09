import { NextResponse, type NextRequest } from 'next/server';
import { constantTimeCompare } from '@/lib/security/constant-time';
import { cleanupExpiredWhatsAppVerifications } from '@/lib/whatsapp/verification';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return handleCleanupCron(request);
}

export async function POST(request: NextRequest) {
  return handleCleanupCron(request);
}

async function handleCleanupCron(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('Authorization');

  // Verify Bearer token - FAIL CLOSED: reject immediately if CRON_SECRET is missing or mismatch
  if (!cronSecret || !constantTimeCompare(authHeader || '', `Bearer ${cronSecret}`)) {
    return NextResponse.json(
      { error: 'Unauthorized: Missing or invalid cron authentication secret' },
      { status: 401 }
    );
  }

  try {
    const result = await cleanupExpiredWhatsAppVerifications();
    logger.info('WhatsApp verifications cleanup cron completed', result);
    return NextResponse.json({
      success: true,
      ...result,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    logger.error('Error running WhatsApp verification cleanup cron', err);
    return NextResponse.json(
      { error: 'Internal cleanup failure' },
      { status: 500 }
    );
  }
}
