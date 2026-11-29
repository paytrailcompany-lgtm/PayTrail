import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { constantTimeCompare } from '@/lib/security/constant-time';
import { decryptWhatsAppSecret } from '@/lib/security/encryption';
import { getWhatsAppProvider } from '@/lib/whatsapp/providers';
import { sendWhatsAppAttentionEmail } from '@/lib/resend';
import { sendSecurityAlert } from '@/lib/security/alerts';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/**
 * Scheduled Cron Worker for Daily WhatsApp Connection Health Checks.
 * Evaluates active Bring-Your-Own WABA connections against Meta Graph API.
 * If credentials are valid, updates verified_name, display_phone_number, and quality_rating.
 * If credentials have been revoked or expired, transitions status to 'error' and
 * dispatches a notification email to the creator while safely activating email fallback.
 */
export async function GET(request: NextRequest) {
  return handleHealthCheck(request);
}

export async function POST(request: NextRequest) {
  return handleHealthCheck(request);
}

async function handleHealthCheck(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('Authorization');

  // Verify Bearer token - FAIL CLOSED: reject immediately if CRON_SECRET is not set or token mismatch
  if (!cronSecret || !constantTimeCompare(authHeader || '', `Bearer ${cronSecret}`)) {
    return NextResponse.json(
      { error: 'Unauthorized: Missing or invalid cron authentication secret' },
      { status: 401 }
    );
  }

  // Privileged service role client
  let supabase: ReturnType<typeof createServiceClient>;
  try {
    supabase = createServiceClient();
  } catch (err) {
    logger.error('Service role client initialization failed in WhatsApp health cron', err);
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === 'production'
            ? 'Service initialization failed'
            : err instanceof Error
              ? err.message
              : 'Service role client initialization failed',
      },
      { status: 500 }
    );
  }

  let checked = 0;
  let healthy = 0;
  let errors = 0;
  let degraded = 0;

  try {
    // 1. Fetch all active BYO WhatsApp connections
    const { data: connections, error: connError } = await supabase
      .from('whatsapp_connections')
      .select('id, user_id, status, phone_number_id, waba_id, app_id, display_phone_number, verified_name, quality_rating, last_verified_at, last_error')
      .eq('status', 'connected');

    if (connError) {
      logger.error('Database error querying whatsapp_connections in health cron', connError);
      return NextResponse.json(
        { error: 'Internal cron error querying connections' },
        { status: 500 }
      );
    }

    const activeConnections = connections || [];
    checked = activeConnections.length;

    if (checked === 0) {
      return NextResponse.json({
        success: true,
        timestamp: new Date().toISOString(),
        checked: 0,
        healthy: 0,
        errors: 0,
        degraded: 0,
      });
    }

    // 2. Fetch encrypted secrets for all active connections
    const connectionIds = activeConnections.map((c) => c.id);
    const { data: secrets, error: secretsError } = await supabase
      .from('whatsapp_connection_secrets')
      .select('connection_id, encrypted_access_token, encrypted_app_secret')
      .in('connection_id', connectionIds);

    if (secretsError) {
      logger.error('Database error querying whatsapp_connection_secrets in health cron', secretsError);
      return NextResponse.json(
        { error: 'Internal cron error querying connection secrets' },
        { status: 500 }
      );
    }

    const secretsMap = new Map<string, { encrypted_access_token: string; encrypted_app_secret: string | null }>();
    (secrets || []).forEach((s) => {
      secretsMap.set(s.connection_id, {
        encrypted_access_token: s.encrypted_access_token,
        encrypted_app_secret: s.encrypted_app_secret,
      });
    });

    const provider = getWhatsAppProvider('meta_cloud_byo');

    // 3. Inspect and verify each active connection
    for (const conn of activeConnections) {
      const secret = secretsMap.get(conn.id);
      if (!secret) {
        errors += 1;
        await supabase
          .from('whatsapp_connections')
          .update({
            status: 'error',
            last_error: 'Connection secrets missing from secure storage',
            last_verified_at: new Date().toISOString(),
          })
          .eq('id', conn.id);
        continue;
      }

      let accessToken: string;
      try {
        accessToken = decryptWhatsAppSecret(secret.encrypted_access_token);
      } catch {
        errors += 1;
        await supabase
          .from('whatsapp_connections')
          .update({
            status: 'error',
            last_error: 'Failed to decrypt access token',
            last_verified_at: new Date().toISOString(),
          })
          .eq('id', conn.id);
        continue;
      }

      let appSecret: string | null = null;
      if (secret.encrypted_app_secret) {
        try {
          appSecret = decryptWhatsAppSecret(secret.encrypted_app_secret);
        } catch {
          appSecret = null;
        }
      }

      // Verify connection via phone number details endpoint
      const verification = await provider.verifyCredentials({
        phoneNumberId: conn.phone_number_id,
        accessToken,
        wabaId: conn.waba_id,
      });

      if (!verification.success) {
        errors += 1;
        const errorMsg = verification.error || 'Meta API verification failed';
        logger.warn('WhatsApp health check failed for connection', {
          connectionId: conn.id,
          userId: conn.user_id,
          error: errorMsg,
        });

        await supabase
          .from('whatsapp_connections')
          .update({
            status: 'error',
            last_error: errorMsg,
            last_verified_at: new Date().toISOString(),
          })
          .eq('id', conn.id);

        // Notify creator via email
        try {
          const { data: userData } = await supabase.auth.admin.getUserById(conn.user_id);
          if (userData?.user?.email) {
            await sendWhatsAppAttentionEmail({
              recipientEmail: userData.user.email,
              recipientName: conn.verified_name || 'Creator',
              displayPhoneNumber: conn.display_phone_number,
              errorMessage: errorMsg,
            });
          }
        } catch (emailErr) {
          logger.error('Failed sending attention email for failed WhatsApp health check', emailErr);
        }
      } else {
        // Verification succeeded! Now optionally check token expiry if app credentials exist
        let tokenWarning: string | null = null;
        if (conn.app_id && appSecret) {
          const tokenDetails = await provider.inspectToken({
            accessToken,
            appId: conn.app_id,
            appSecret,
          });

          if (!tokenDetails.isValid) {
            errors += 1;
            const errorMsg = tokenDetails.error || 'Access token invalid or revoked';
            await supabase
              .from('whatsapp_connections')
              .update({
                status: 'error',
                last_error: errorMsg,
                last_verified_at: new Date().toISOString(),
              })
              .eq('id', conn.id);

            try {
              const { data: userData } = await supabase.auth.admin.getUserById(conn.user_id);
              if (userData?.user?.email) {
                await sendWhatsAppAttentionEmail({
                  recipientEmail: userData.user.email,
                  recipientName: conn.verified_name || 'Creator',
                  displayPhoneNumber: conn.display_phone_number,
                  errorMessage: errorMsg,
                });
              }
            } catch (notifyErr) {
              logger.error('Failed sending attention email for invalid token inspection', notifyErr);
            }
            continue;
          }

          if (!tokenDetails.isPermanent && tokenDetails.expiresAt > 0) {
            const nowSec = Math.floor(Date.now() / 1000);
            const remainingHours = Math.round((tokenDetails.expiresAt - nowSec) / 3600);
            if (remainingHours <= 48) {
              degraded += 1;
              tokenWarning = `Temporary token expires in ~${Math.max(1, remainingHours)} hours. Reconnect with a Permanent System User Token.`;
            }
          }
        }

        healthy += 1;
        await supabase
          .from('whatsapp_connections')
          .update({
            verified_name: verification.verifiedName || conn.verified_name,
            display_phone_number: verification.displayPhoneNumber || conn.display_phone_number,
            quality_rating: verification.qualityRating || conn.quality_rating,
            last_verified_at: new Date().toISOString(),
            last_error: tokenWarning,
          })
          .eq('id', conn.id);
      }
    }

    if (errors > 0) {
      await sendSecurityAlert({
        type: 'JOB_FAILURE',
        severity: 'MEDIUM',
        source: 'whatsapp_health_cron',
        details: { checked, healthy, errors, degraded },
      });
    }

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      checked,
      healthy,
      errors,
      degraded,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown health check error';
    logger.error('WhatsApp health cron exception', err);
    await sendSecurityAlert({
      type: 'JOB_FAILURE',
      severity: 'MEDIUM',
      source: 'whatsapp_health_cron',
      details: { error: message },
    });
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === 'production'
            ? 'Internal health check error'
            : message,
      },
      { status: 500 }
    );
  }
}
