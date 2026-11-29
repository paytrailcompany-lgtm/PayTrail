'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import {
  saveConnectionSchema,
  checkTokenSchema,
  testSendSchema,
  replaceCredentialsSchema,
  type SaveConnectionInput,
  type CheckTokenInput,
  type TestSendInput,
  type ReplaceCredentialsInput,
} from '@/lib/validations/whatsapp-byo';
import {
  wabaConnectSchema,
  wabaSettingsSchema,
  type WabaConnectInput,
  type WabaSettingsInput,
  type TestMessageInput,
} from '@/lib/validations/waba';
import {
  encryptWhatsAppSecret,
  decryptWhatsAppSecret,
  decrypt,
  generateWebhookVerifyToken,
} from '@/lib/security/encryption';
import { logAuditEvent } from '@/lib/audit';
import { canAccessWhatsAppBusinessReminders } from '@/lib/plans';
import { logger } from '@/lib/logger';
import { rateLimitWaba } from '@/lib/security/ratelimit';
import { getWhatsAppProvider } from '@/lib/whatsapp/providers';
import {
  RECOMMENDED_TEMPLATES,
  buildTemplateParameters,
} from '@/lib/whatsapp/templates';
import type {
  WhatsAppConnectionPublicView,
  TokenInspectionResult,
} from '@/lib/whatsapp/types';
import type { WabaConnectionSettings, Json } from '@/lib/types/database';

// Legacy interface preserved for backward-compatibility with existing cards
export interface WabaPublicDetails {
  id: string;
  wabaId: string;
  phoneNumberId: string;
  phoneNumber: string;
  businessName: string;
  connectionStatus: string;
  qualityRating: string | null;
  verifiedName: string | null;
  codeVerificationStatus: string | null;
  settings: WabaConnectionSettings;
  lastVerifiedAt: string;
  tokenLast4?: string;
  appSecretLast4?: string | null;
  webhookCallbackUrl?: string;
}

export interface WabaTemplateItem {
  id: string;
  templateName: string;
  category: string;
  status: string;
  language: string;
  bodyText: string;
}

/**
 * Retrieves the creator's current WhatsApp connection status and templates.
 * Safe: Never returns decrypted access tokens or secrets to client.
 */
export async function getWabaConnectionAction(): Promise<{
  isConnected: boolean;
  connection: WabaPublicDetails | null;
  templates: WabaTemplateItem[];
  userPlan: string;
  canAccess: boolean;
  publicView: WhatsAppConnectionPublicView | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      isConnected: false,
      connection: null,
      templates: [],
      userPlan: 'free',
      canAccess: false,
      publicView: null,
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single();

  const userPlan = profile?.plan || 'free';
  const canAccess = canAccessWhatsAppBusinessReminders(userPlan);

  // Query new BYO whatsapp_connections table first
  const { data: conn } = await supabase
    .from('whatsapp_connections')
    .select('*')
    .eq('user_id', user.id)
    .neq('status', 'disconnected')
    .maybeSingle();

  // Query templates
  const { data: tmpls } = await supabase
    .from('waba_templates')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });

  const templates: WabaTemplateItem[] = (tmpls || []).map((t) => ({
    id: t.id,
    templateName: t.template_name,
    category: t.category,
    status: t.status,
    language: t.language,
    bodyText: t.body_text,
  }));

  if (!conn) {
    // Check legacy creator_waba_connections if present
    const { data: legacyConn } = await supabase
      .from('creator_waba_connections')
      .select('*')
      .eq('user_id', user.id)
      .eq('connection_status', 'connected')
      .maybeSingle();

    if (legacyConn) {
      return {
        isConnected: true,
        connection: {
          id: legacyConn.id,
          wabaId: legacyConn.waba_id,
          phoneNumberId: legacyConn.phone_number_id,
          phoneNumber: legacyConn.phone_number,
          businessName: legacyConn.business_name,
          connectionStatus: legacyConn.connection_status,
          qualityRating: legacyConn.quality_rating,
          verifiedName: legacyConn.verified_name,
          codeVerificationStatus: legacyConn.code_verification_status,
          settings: (legacyConn.settings as WabaConnectionSettings) || {
            auto_send: true,
            fallback_to_email: true,
            quiet_hours_start: '20:00',
            quiet_hours_end: '09:00',
          },
          lastVerifiedAt: legacyConn.last_verified_at,
        },
        templates,
        userPlan,
        canAccess,
        publicView: null,
      };
    }

    return {
      isConnected: false,
      connection: null,
      templates,
      userPlan,
      canAccess,
      publicView: null,
    };
  }

  // Fetch token last4, app secret last4, and verify token from secrets table using server service role
  const serviceDb = createServiceClient();
  const { data: secretRow } = await serviceDb
    .from('whatsapp_connection_secrets')
    .select('token_last4, app_secret_last4, webhook_verify_token')
    .eq('connection_id', conn.id)
    .maybeSingle();

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://paytrail.online';
  const webhookCallbackUrl = `${baseUrl}/api/webhooks/whatsapp/${conn.id}`;

  const publicView: WhatsAppConnectionPublicView = {
    id: conn.id,
    userId: conn.user_id,
    status: conn.status,
    phoneNumberId: conn.phone_number_id,
    wabaId: conn.waba_id,
    appId: conn.app_id,
    displayPhoneNumber: conn.display_phone_number,
    verifiedName: conn.verified_name,
    qualityRating: conn.quality_rating || 'GREEN',
    tokenLast4: secretRow?.token_last4 || '••••',
    appSecretLast4: secretRow?.app_secret_last4 || null,
    webhookCallbackUrl,
    webhookVerifyToken: secretRow?.webhook_verify_token || null,
    lastVerifiedAt: conn.last_verified_at,
    lastWebhookAt: conn.last_webhook_at,
    lastError: conn.last_error,
    consentAcknowledgedAt: conn.consent_acknowledged_at,
    consentNoticeVersion: conn.consent_notice_version,
    createdAt: conn.created_at,
  };

  const isConnected = conn.status === 'connected';

  return {
    isConnected,
    connection: {
      id: conn.id,
      wabaId: conn.waba_id,
      phoneNumberId: conn.phone_number_id,
      phoneNumber: conn.display_phone_number,
      businessName: conn.verified_name || 'WhatsApp Business',
      connectionStatus: conn.status,
      qualityRating: conn.quality_rating,
      verifiedName: conn.verified_name,
      codeVerificationStatus: 'VERIFIED',
      settings: {
        auto_send: true,
        fallback_to_email: true,
        quiet_hours_start: '20:00',
        quiet_hours_end: '09:00',
      },
      lastVerifiedAt: conn.last_verified_at,
      tokenLast4: secretRow?.token_last4,
      appSecretLast4: secretRow?.app_secret_last4,
      webhookCallbackUrl,
    },
    templates,
    userPlan,
    canAccess,
    publicView,
  };
}

/**
 * Action 1: saveConnectionAction
 *
 * Validates input, verifies credentials with Meta Graph API from the server,
 * encrypts access token and app secret with AES-256-GCM, stores them in the segregated
 * secrets table, logs audit event, and returns safe connection status (no secrets).
 */
export async function saveConnectionAction(
  rawInput: SaveConnectionInput
): Promise<{
  success: boolean;
  error?: string;
  connection?: WhatsAppConnectionPublicView;
}> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized. Please sign in.' };
  }

  const rl = await rateLimitWaba(user.id);
  if (!rl.success) {
    return { success: false, error: 'Too many WhatsApp connection attempts. Please wait a minute.' };
  }

  // 1. Verify Plan Entitlements
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan, full_name, business_name')
    .eq('id', user.id)
    .single();

  if (!canAccessWhatsAppBusinessReminders(profile?.plan)) {
    return {
      success: false,
      error: 'WhatsApp Business integration is available exclusively on Pro and Agency plans.',
    };
  }

  // 2. Validate Input
  const parsed = saveConnectionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid WhatsApp credentials provided.',
    };
  }

  const { phoneNumberId, wabaId, appId, appSecret, accessToken, consentNoticeVersion } = parsed.data;

  // 3. Server-Only Meta Graph API Verification
  const provider = getWhatsAppProvider();
  const verification = await provider.verifyCredentials({
    phoneNumberId,
    accessToken,
    wabaId,
  });

  if (!verification.success) {
    return {
      success: false,
      error: verification.error || 'Failed to verify WhatsApp credentials with Meta.',
    };
  }

  // 4. Encrypt Secrets
  const encToken = encryptWhatsAppSecret(accessToken);
  const encSecret = appSecret ? encryptWhatsAppSecret(appSecret) : null;
  const verifyToken = generateWebhookVerifyToken();

  const serviceDb = createServiceClient();

  // 5. Upsert whatsapp_connections row
  const nowIso = new Date().toISOString();
  const { data: connRow, error: connError } = await serviceDb
    .from('whatsapp_connections')
    .upsert(
      {
        user_id: user.id,
        phone_number_id: phoneNumberId,
        waba_id: wabaId,
        app_id: appId || null,
        display_phone_number: verification.displayPhoneNumber || '',
        verified_name: verification.verifiedName || profile?.business_name || null,
        quality_rating: verification.qualityRating || 'GREEN',
        status: 'connected',
        last_verified_at: nowIso,
        last_error: null,
        consent_acknowledged_at: nowIso,
        consent_notice_version: consentNoticeVersion || '2026.1',
        updated_at: nowIso,
      },
      { onConflict: 'phone_number_id' }
    )
    .select()
    .single();

  if (connError || !connRow) {
    logger.error('Failed saving whatsapp_connections row', { error: connError });
    return {
      success: false,
      error:
        connError?.code === '23505'
          ? 'This Phone Number ID is already connected to another account.'
          : 'Database error saving WhatsApp connection metadata.',
    };
  }

  // 6. Save Segregated Secrets in whatsapp_connection_secrets (Server Service Role Only)
  const { error: secretError } = await serviceDb
    .from('whatsapp_connection_secrets')
    .upsert(
      {
        connection_id: connRow.id,
        encrypted_access_token: encToken.encrypted,
        token_key_version: encToken.keyVersion,
        token_last4: encToken.last4,
        encrypted_app_secret: encSecret?.encrypted || null,
        app_secret_key_version: encSecret?.keyVersion || null,
        app_secret_last4: encSecret?.last4 || null,
        webhook_verify_token: verifyToken,
        updated_at: nowIso,
      },
      { onConflict: 'connection_id' }
    );

  if (secretError) {
    logger.error('Failed saving whatsapp_connection_secrets row', { error: secretError });
    return { success: false, error: 'Database error securing connection secrets.' };
  }

  // 7. Record statutory consent in consent_records if table is present
  try {
    await serviceDb.from('consent_records').insert({
      user_id: user.id,
      purpose: 'whatsapp_notifications',
      status: 'granted',
      notice_version: consentNoticeVersion || '2026.1',
      channel: 'onboarding',
      ip_hash: 'system_service_role',
      user_agent: 'paytrail_waba_wizard',
    });
  } catch (consentErr) {
    logger.warn('Failed recording consent_records row for WABA connection', { error: consentErr });
  }

  // 8. Log Audit Event (Never contains raw tokens or secrets)
  await logAuditEvent({
    userId: user.id,
    action: 'whatsapp_connection_created',
    entityType: 'whatsapp_connections',
    entityId: connRow.id,
    metadata: {
      phone_number_id: phoneNumberId,
      waba_id: wabaId,
      token_last4: encToken.last4,
      verified_name: verification.verifiedName || null,
    },
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://paytrail.online';
  const webhookCallbackUrl = `${baseUrl}/api/webhooks/whatsapp/${connRow.id}`;

  revalidatePath('/settings/integrations/whatsapp');
  revalidatePath('/settings');
  revalidatePath('/deals');

  return {
    success: true,
    connection: {
      id: connRow.id,
      userId: user.id,
      status: 'connected',
      phoneNumberId,
      wabaId,
      appId: appId || null,
      displayPhoneNumber: verification.displayPhoneNumber || '',
      verifiedName: verification.verifiedName || null,
      qualityRating: verification.qualityRating || 'GREEN',
      tokenLast4: encToken.last4,
      appSecretLast4: encSecret?.last4 || null,
      webhookCallbackUrl,
      webhookVerifyToken: verifyToken,
      lastVerifiedAt: nowIso,
      lastWebhookAt: null,
      lastError: null,
      consentAcknowledgedAt: nowIso,
      consentNoticeVersion: consentNoticeVersion || '2026.1',
      createdAt: connRow.created_at,
    },
  };
}

/**
 * Action 2: checkTokenAction
 *
 * Runs Meta token introspection (/debug_token) to identify whether a token
 * is permanent or temporary, and confirms required scopes.
 */
export async function checkTokenAction(
  rawInput: CheckTokenInput
): Promise<TokenInspectionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      isValid: false,
      isPermanent: false,
      expiresAt: 0,
      scopes: [],
      hasRequiredMessagingScope: false,
      hasRequiredManagementScope: false,
      error: 'Unauthorized',
    };
  }

  const parsed = checkTokenSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      isValid: false,
      isPermanent: false,
      expiresAt: 0,
      scopes: [],
      hasRequiredMessagingScope: false,
      hasRequiredManagementScope: false,
      error: parsed.error.issues[0]?.message || 'Invalid input for token inspection',
    };
  }

  const provider = getWhatsAppProvider();
  return provider.inspectToken(parsed.data);
}

/**
 * Action 3: testSendAction
 *
 * Sends a live approved template reminder to the creator's own phone number.
 */
export async function testSendAction(
  rawInput: TestSendInput
): Promise<{ success: boolean; error?: string; messageId?: string }> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const rl = await rateLimitWaba(user.id);
  if (!rl.success) {
    return { success: false, error: 'Too many test requests. Please wait a minute.' };
  }

  const parsed = testSendSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message };
  }

  // Fetch connection
  const { data: conn } = await supabase
    .from('whatsapp_connections')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'connected')
    .single();

  if (!conn) {
    return { success: false, error: 'No active WhatsApp connection available.' };
  }

  // Fetch decrypted secret via server service client
  const serviceDb = createServiceClient();
  const { data: secretRow } = await serviceDb
    .from('whatsapp_connection_secrets')
    .select('encrypted_access_token')
    .eq('connection_id', conn.id)
    .single();

  if (!secretRow) {
    return { success: false, error: 'Connection credentials not found.' };
  }

  const token = decryptWhatsAppSecret(secretRow.encrypted_access_token);
  const templateName = parsed.data.templateName || RECOMMENDED_TEMPLATES.due_today.templateName;

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name')
    .eq('id', user.id)
    .single();

  const creatorName = profile?.full_name || profile?.business_name || 'Creator Studio';
  const params = buildTemplateParameters('due_today', {
    brandName: 'Test Brand Partner',
    milestoneName: 'Sample Collaboration Milestone',
    amountFormatted: '15,000',
    invoiceNumber: 'INV-TEST-001',
    creatorName,
  });

  const provider = getWhatsAppProvider();
  const result = await provider.sendTemplate(
    {
      phoneNumberId: conn.phone_number_id,
      accessToken: token,
    },
    {
      to: parsed.data.recipientPhone,
      templateName,
      languageCode: 'en_US',
      bodyParameters: params,
    }
  );

  if (result.success) {
    await logAuditEvent({
      userId: user.id,
      action: 'whatsapp_connection_tested',
      entityType: 'whatsapp_connections',
      entityId: conn.id,
      metadata: {
        template: templateName,
        messageId: result.messageId || null,
      },
    });
  }

  return result;
}

/**
 * Action 4: disconnectAction
 *
 * Immediately destroys secrets in whatsapp_connection_secrets, marks
 * whatsapp_connections as disconnected, logs audit event, and returns fallback notice.
 */
export async function disconnectConnectionAction(): Promise<{
  success: boolean;
  error?: string;
  fallbackNotice?: string;
}> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const serviceDb = createServiceClient();
  const { data: conn } = await supabase
    .from('whatsapp_connections')
    .select('id')
    .eq('user_id', user.id)
    .neq('status', 'disconnected')
    .maybeSingle();

  if (!conn) {
    return { success: false, error: 'No active WhatsApp connection to disconnect.' };
  }

  // 1. Immediately delete secrets
  await serviceDb
    .from('whatsapp_connection_secrets')
    .delete()
    .eq('connection_id', conn.id);

  // 2. Mark connection disconnected
  await serviceDb
    .from('whatsapp_connections')
    .update({
      status: 'disconnected',
      updated_at: new Date().toISOString(),
    })
    .eq('id', conn.id);

  // 3. Record statutory consent withdrawal in consent_records if table is present
  try {
    await serviceDb.from('consent_records').insert({
      user_id: user.id,
      purpose: 'whatsapp_notifications',
      status: 'withdrawn',
      notice_version: '2026.1',
      channel: 'privacy_center',
      ip_hash: 'system_service_role',
      user_agent: 'paytrail_waba_disconnect',
    });
  } catch (consentErr) {
    logger.warn('Failed recording consent_records withdrawal for WABA disconnect', { error: consentErr });
  }

  // 4. Log Audit Event
  await logAuditEvent({
    userId: user.id,
    action: 'whatsapp_connection_disconnected',
    entityType: 'whatsapp_connections',
    entityId: conn.id,
  });

  revalidatePath('/settings/integrations/whatsapp');
  revalidatePath('/settings');
  revalidatePath('/deals');

  return {
    success: true,
    fallbackNotice:
      'Your WhatsApp Business account has been disconnected. All scheduled milestone payment reminders will seamlessly fall back to email notifications without disruption.',
  };
}

/**
 * Action 5: replaceCredentialsAction
 *
 * Rotates access token or app secret without destroying connection history or ID.
 */
export async function replaceCredentialsAction(
  rawInput: ReplaceCredentialsInput
): Promise<{ success: boolean; error?: string; tokenLast4?: string }> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const rl = await rateLimitWaba(user.id);
  if (!rl.success) {
    return { success: false, error: 'Too many requests. Please wait a minute.' };
  }

  const parsed = replaceCredentialsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message };
  }

  const { accessToken, appSecret } = parsed.data;

  const { data: conn } = await supabase
    .from('whatsapp_connections')
    .select('*')
    .eq('user_id', user.id)
    .neq('status', 'disconnected')
    .single();

  if (!conn) {
    return { success: false, error: 'No active connection found to update.' };
  }

  // Verify new token with Meta
  const provider = getWhatsAppProvider();
  const verification = await provider.verifyCredentials({
    phoneNumberId: conn.phone_number_id,
    accessToken,
    wabaId: conn.waba_id,
  });

  if (!verification.success) {
    return {
      success: false,
      error: verification.error || 'Failed to verify new access token with Meta.',
    };
  }

  // Encrypt replacement secrets
  const encToken = encryptWhatsAppSecret(accessToken);
  const encSecret = appSecret ? encryptWhatsAppSecret(appSecret) : null;

  const serviceDb = createServiceClient();
  const nowIso = new Date().toISOString();

  await serviceDb
    .from('whatsapp_connection_secrets')
    .update({
      encrypted_access_token: encToken.encrypted,
      token_key_version: encToken.keyVersion,
      token_last4: encToken.last4,
      ...(encSecret
        ? {
            encrypted_app_secret: encSecret.encrypted,
            app_secret_key_version: encSecret.keyVersion,
            app_secret_last4: encSecret.last4,
          }
        : {}),
      updated_at: nowIso,
    })
    .eq('connection_id', conn.id);

  await serviceDb
    .from('whatsapp_connections')
    .update({
      quality_rating: verification.qualityRating || conn.quality_rating,
      verified_name: verification.verifiedName || conn.verified_name,
      status: 'connected',
      last_verified_at: nowIso,
      last_error: null,
      updated_at: nowIso,
    })
    .eq('id', conn.id);

  await logAuditEvent({
    userId: user.id,
    action: 'whatsapp_connection_replaced',
    entityType: 'whatsapp_connections',
    entityId: conn.id,
    metadata: {
      token_last4: encToken.last4,
    },
  });

  revalidatePath('/settings/integrations/whatsapp');

  return {
    success: true,
    tokenLast4: encToken.last4,
  };
}

/**
 * Action 6: createRecommendedTemplatesAction
 *
 * Programmatically creates PayTrail's 5 recommended UTILITY reminder templates
 * directly in the user's Meta WABA via POST /{wabaId}/message_templates.
 */
export async function createRecommendedTemplatesAction(): Promise<{
  success: boolean;
  createdCount: number;
  results: Array<{ name: string; success: boolean; error?: string }>;
}> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, createdCount: 0, results: [] };
  }

  const { data: conn } = await supabase
    .from('whatsapp_connections')
    .select('id, waba_id')
    .eq('user_id', user.id)
    .eq('status', 'connected')
    .single();

  if (!conn) {
    return {
      success: false,
      createdCount: 0,
      results: [{ name: 'all', success: false, error: 'No active connection found.' }],
    };
  }

  const serviceDb = createServiceClient();
  const { data: secretRow } = await serviceDb
    .from('whatsapp_connection_secrets')
    .select('encrypted_access_token')
    .eq('connection_id', conn.id)
    .single();

  if (!secretRow) {
    return {
      success: false,
      createdCount: 0,
      results: [{ name: 'all', success: false, error: 'Credentials not found.' }],
    };
  }

  const token = decryptWhatsAppSecret(secretRow.encrypted_access_token);
  const provider = getWhatsAppProvider();

  const templateList = Object.values(RECOMMENDED_TEMPLATES);
  const results: Array<{ name: string; success: boolean; error?: string }> = [];
  let createdCount = 0;

  for (const template of templateList) {
    const res = await provider.createTemplate({
      wabaId: conn.waba_id,
      accessToken: token,
      template,
    });

    results.push({
      name: template.templateName,
      success: res.success,
      error: res.error,
    });

    if (res.success) {
      createdCount++;
      // Save in waba_templates
      await supabase.from('waba_templates').upsert(
        {
          user_id: user.id,
          waba_id: conn.waba_id,
          template_name: template.templateName,
          language: template.language,
          category: template.category,
          status: (res.status?.toUpperCase() as 'APPROVED' | 'PENDING') || 'PENDING',
          body_text: template.bodyText,
          variables_schema: template.variableSlots as unknown as Json,
        },
        { onConflict: 'user_id,template_name,language' }
      );
    }
  }

  revalidatePath('/settings/integrations/whatsapp');

  return {
    success: createdCount > 0,
    createdCount,
    results,
  };
}

/**
 * Action 7: syncTemplatesAction
 *
 * Polls Meta Graph API for template approval statuses (APPROVED, PENDING, REJECTED).
 */
export async function syncTemplatesAction(): Promise<{
  success: boolean;
  templates: WabaTemplateItem[];
  error?: string;
}> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, templates: [], error: 'Unauthorized' };
  }

  const { data: conn } = await supabase
    .from('whatsapp_connections')
    .select('id, waba_id')
    .eq('user_id', user.id)
    .eq('status', 'connected')
    .single();

  if (!conn) {
    return { success: false, templates: [], error: 'No active connection found.' };
  }

  const serviceDb = createServiceClient();
  const { data: secretRow } = await serviceDb
    .from('whatsapp_connection_secrets')
    .select('encrypted_access_token')
    .eq('connection_id', conn.id)
    .single();

  if (!secretRow) {
    return { success: false, templates: [], error: 'Credentials not found.' };
  }

  const token = decryptWhatsAppSecret(secretRow.encrypted_access_token);
  const provider = getWhatsAppProvider();
  const remote = await provider.fetchTemplates({
    wabaId: conn.waba_id,
    accessToken: token,
  });

  if (!remote.success || !remote.templates) {
    return { success: false, templates: [], error: remote.error };
  }

  // Update statuses in waba_templates
  for (const remoteTmpl of remote.templates) {
    await supabase
      .from('waba_templates')
      .update({
        status: remoteTmpl.status,
      })
      .eq('user_id', user.id)
      .eq('template_name', remoteTmpl.name);
  }

  const { data: updatedTmpls } = await supabase
    .from('waba_templates')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });

  const templates: WabaTemplateItem[] = (updatedTmpls || []).map((t) => ({
    id: t.id,
    templateName: t.template_name,
    category: t.category,
    status: t.status,
    language: t.language,
    bodyText: t.body_text,
  }));

  revalidatePath('/settings/integrations/whatsapp');

  return {
    success: true,
    templates,
  };
}

/**
 * ============================================================================
 * LEGACY BACKWARD-COMPATIBILITY ALIASES & ACTIONS
 * These exports are preserved for existing UI cards (waba-landing-card,
 * waba-dashboard-card, waba-activity-table) until Phase 4 UI migration.
 * ============================================================================
 */

/**
 * Legacy connect action wrapper delegating to saveConnectionAction.
 */
export async function connectWabaAccountAction(
  rawInput: WabaConnectInput
): Promise<{ success: boolean; error?: string; verifiedName?: string | null }> {
  await assertNotViewAsReadOnly();
  const parsed = wabaConnectSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid WhatsApp Business credentials provided.',
    };
  }

  const { wabaId, phoneNumberId, businessName, accessToken } = parsed.data;
  const res = await saveConnectionAction({
    phoneNumberId,
    wabaId,
    accessToken,
    consentNoticeVersion: '2026.1',
  });

  return {
    success: res.success,
    error: res.error,
    verifiedName: res.connection?.verifiedName || businessName,
  };
}

/**
 * Legacy test connection action delegating to testSendAction.
 */
export async function testWabaConnectionAction(
  rawInput: TestMessageInput
): Promise<{ success: boolean; error?: string; messageId?: string }> {
  return testSendAction({
    recipientPhone: rawInput.recipientPhone,
    templateName: rawInput.templateName,
  });
}

/**
 * Legacy update settings action for quiet hours, auto-send, and fallback.
 */
export async function updateWabaSettingsAction(
  rawInput: WabaSettingsInput
): Promise<{ success: boolean; error?: string }> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const parsed = wabaSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message };
  }

  const newSettings: WabaConnectionSettings = {
    auto_send: parsed.data.autoSend,
    fallback_to_email: parsed.data.fallbackToEmail,
    quiet_hours_start: parsed.data.quietHoursStart,
    quiet_hours_end: parsed.data.quietHoursEnd,
  };

  await supabase
    .from('creator_waba_connections')
    .update({
      settings: newSettings,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', user.id);

  revalidatePath('/settings/integrations/whatsapp');
  return { success: true };
}

/**
 * Legacy disconnect action delegating to disconnectConnectionAction.
 */
export async function disconnectWabaAccountAction(): Promise<{
  success: boolean;
  error?: string;
}> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  // Update legacy table if exists
  await supabase
    .from('creator_waba_connections')
    .update({
      connection_status: 'disconnected',
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', user.id);

  const res = await disconnectConnectionAction();
  return {
    success: res.success,
    error: res.error,
  };
}

/**
 * Retries a failed reminder from whatsapp_reminder_logs.
 */
export async function retryFailedReminderAction(
  logId: string
): Promise<{ success: boolean; error?: string }> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const { data: log } = await supabase
    .from('whatsapp_reminder_logs')
    .select('*')
    .eq('id', logId)
    .eq('user_id', user.id)
    .single();

  if (!log) {
    return { success: false, error: 'Reminder log not found.' };
  }

  // Check new whatsapp_connections first
  const { data: conn } = await supabase
    .from('whatsapp_connections')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'connected')
    .maybeSingle();

  let token: string | null = null;
  let phoneNumberId = conn?.phone_number_id;

  if (conn) {
    const serviceDb = createServiceClient();
    const { data: secretRow } = await serviceDb
      .from('whatsapp_connection_secrets')
      .select('encrypted_access_token')
      .eq('connection_id', conn.id)
      .single();
    if (secretRow?.encrypted_access_token) {
      token = decryptWhatsAppSecret(secretRow.encrypted_access_token);
    }
  }

  // Fallback to legacy creator_waba_connections
  if (!token) {
    const { data: legacyConn } = await supabase
      .from('creator_waba_connections')
      .select('*')
      .eq('user_id', user.id)
      .eq('connection_status', 'connected')
      .maybeSingle();

    if (legacyConn?.encrypted_access_token) {
      token = decrypt(legacyConn.encrypted_access_token);
      phoneNumberId = legacyConn.phone_number_id;
    }
  }

  if (!token || !phoneNumberId) {
    return { success: false, error: 'No active WhatsApp Business connection available.' };
  }

  const { data: milestone } = await supabase
    .from('milestones')
    .select('*')
    .eq('id', log.milestone_id)
    .single();

  let creatorName = 'Creator';
  if (milestone) {
    const { data: deal } = await supabase
      .from('deals')
      .select('id, profiles(full_name, business_name)')
      .eq('id', milestone.deal_id)
      .single();
    const prof = (deal as { profiles?: { full_name?: string | null; business_name?: string | null } } | null)?.profiles;
    creatorName = prof?.full_name || prof?.business_name || 'Creator';
  }

  const brandName = log.brand_name || 'Brand Partner';
  const milestoneName = milestone?.custom_label || milestone?.label || 'Milestone';
  const amountFormatted = milestone?.amount_paise
    ? (milestone.amount_paise / 100).toLocaleString('en-IN')
    : '0';

  const provider = getWhatsAppProvider();
  const sendResult = await provider.sendTemplate(
    {
      phoneNumberId,
      accessToken: token,
    },
    {
      to: log.recipient_phone,
      templateName: log.template_name,
      languageCode: 'en_US',
      bodyParameters: [brandName, milestoneName, `₹${amountFormatted}`, creatorName],
    }
  );

  await supabase
    .from('whatsapp_reminder_logs')
    .update({
      status: sendResult.success ? 'sent' : 'failed',
      meta_message_id: sendResult.messageId || log.meta_message_id,
      error_message: sendResult.error || null,
      retry_count: (log.retry_count || 0) + 1,
      sent_at: sendResult.success ? new Date().toISOString() : log.sent_at,
      updated_at: new Date().toISOString(),
    })
    .eq('id', logId);

  revalidatePath('/settings/integrations/whatsapp/activity');

  return {
    success: sendResult.success,
    error: sendResult.error,
  };
}
