import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Public Health Check Endpoint
 *
 * Returns a minimal liveness payload with zero sensitive metadata,
 * environment details, or database/provider credentials.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-store, no-cache, must-revalidate, max-age=0',
      },
    }
  );
}
