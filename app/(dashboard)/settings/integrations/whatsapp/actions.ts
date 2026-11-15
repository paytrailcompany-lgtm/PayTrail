'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import {
  wabaConnectSchema,
  wabaSettingsSchema,
  testMessageSchema,
  type WabaConnectInput,
  type WabaSettingsInput,
  type TestMessageInput,
} from '@/lib/validations/waba';
import { uuidSchema } from '@/lib/validations/common';
import {
  verifyWabaCredentials,
  sendWabaTemplateMessage,
  subscribeWabaWebhook,
  buildWabaTemplateParameters,
  WABA_TEMPLATE_DEFINITIONS,
  type WabaTemplateKey,
} from '@/lib/whatsapp/business-client';
import { encrypt, decrypt } from '@/lib/security/encryption';
import { canAccessWhatsAppBusinessReminders } from '@/lib/plans';
import { logger } from '@/lib/logger';
import { rateLimitWaba } from '@/lib/security/ratelimit';
import type { WabaConnectionSettings } from '@/lib/types/database';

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
 * Retrieves the creator's current WABA connection status and templates
 * Safe: Never returns decrypted or encrypted access tokens to client
 */
export async function getWabaConnectionAction(): Promise<{
  isConnected: boolean;
  connection: WabaPublicDetails | null;
  templates: WabaTemplateItem[];
  userPlan: string;
  canAccess: boolean;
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
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single();

  const userPlan = profile?.plan || 'free';
  const canAccess = canAccessWhatsAppBusinessReminders(userPlan);

  const { data: conn } = await supabase
    .from('creator_waba_connections')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  const { data: tmpls } = await supabase
    .from('waba_templates')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });

  const isConnected = conn?.connection_status === 'connected';

  const connection: WabaPublicDetails | null = conn
    ? {
        id: conn.id,
        wabaId: conn.waba_id,
        phoneNumberId: conn.phone_number_id,
        phoneNumber: conn.phone_number,
        businessName: conn.business_name,
        connectionStatus: conn.connection_status,
        qualityRating: conn.quality_rating,
        verifiedName: conn.verified_name,
        codeVerificationStatus: conn.code_verification_status,
        settings: (conn.settings as WabaConnectionSettings) || {
          auto_send: true,
          fallback_to_email: true,
          quiet_hours_start: '20:00',
          quiet_hours_end: '09:00',
        },
        lastVerifiedAt: conn.last_verified_at,
      }
    : null;

  const templates: WabaTemplateItem[] = (tmpls || []).map((t) => ({
    id: t.id,
    templateName: t.template_name,
    category: t.category,
    status: t.status,
    language: t.language,
    bodyText: t.body_text,
  }));

  return {
    isConnected,
    connection,
    templates,
    userPlan,
    canAccess,
  };
}

/**
 * Validates Meta WABA credentials via Graph API, encrypts access token with AES-256-GCM,
 * and saves the connection for the creator.
 */
export async function connectWabaAccountAction(
  rawInput: WabaConnectInput
): Promise<{ success: boolean; error?: string; verifiedName?: string | null }> {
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

  // 1. Verify Plan Entitlements (WhatsApp Reminders are Pro-only)
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan, full_name, business_name')
    .eq('id', user.id)
    .single();

  if (!canAccessWhatsAppBusinessReminders(profile?.plan)) {
    return {
      success: false,
      error:
        'Official WhatsApp Business reminders are available exclusively on the Pro plan. Please upgrade to connect your WABA.',
    };
  }

  // 2. Validate input schema
  const parsed = wabaConnectSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid WhatsApp Business credentials provided.',
    };
  }

  const { wabaId, phoneNumberId, phoneNumber, businessName, accessToken } = parsed.data;

  // 3. Genuine Meta Graph API verification
  const verification = await verifyWabaCredentials({
    phoneNumberId,
    accessToken,
    wabaId,
  });

  if (!verification.success || !verification.data) {
    return {
      success: false,
      error: verification.error || 'Failed to verify WhatsApp Business credentials with Meta.',
    };
  }

  // 4. Encrypt sensitive Meta access token using AES-256-GCM
  const encryptedToken = encrypt(accessToken);

  // 5. Upsert connection record into creator_waba_connections
  const { error: upsertError } = await supabase.from('creator_waba_connections').upsert(
    {
      user_id: user.id,
      waba_id: wabaId,
      phone_number_id: phoneNumberId,
      phone_number: phoneNumber,
      business_name: businessName,
      encrypted_access_token: encryptedToken,
      connection_status: 'connected',
      quality_rating: verification.data.qualityRating,
      verified_name: verification.data.verifiedName || businessName,
      code_verification_status: verification.data.codeVerificationStatus,
      last_verified_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (upsertError) {
    logger.error('Failed saving WABA connection', { error: upsertError });
    return { success: false, error: 'Database error saving WhatsApp connection.' };
  }

  // 6. Automatically register default approved message templates
  const templatesToSeed = Object.values(WABA_TEMPLATE_DEFINITIONS).map((tmpl) => ({
    user_id: user.id,
    waba_id: wabaId,
    template_name: tmpl.name,
    language: tmpl.language,
    category: tmpl.category,
    status: 'APPROVED' as const,
    body_text: tmpl.bodyText,
    variables_schema: [...tmpl.variableSlots] as unknown as string[],
  }));

  for (const tmpl of templatesToSeed) {
    await supabase.from('waba_templates').upsert(tmpl, {
      onConflict: 'user_id,template_name,language',
    });
  }

  // 7. Subscribe WABA Webhook for delivery receipts
  await subscribeWabaWebhook({ wabaId, accessToken });

  revalidatePath('/settings/integrations/whatsapp');
  revalidatePath('/settings');
  revalidatePath('/deals');

  return {
    success: true,
    verifiedName: verification.data.verifiedName,
  };
}

/**
 * Dispatches a test reminder message from creator's WABA number to verify outgoing delivery.
 */
export async function testWabaConnectionAction(
  rawInput: TestMessageInput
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
    return { success: false, error: 'Too many test message requests. Please wait a minute.' };
  }

  const parsed = testMessageSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message };
  }

  // Fetch connection & profile
  const { data: conn } = await supabase
    .from('creator_waba_connections')
    .select('*')
    .eq('user_id', user.id)
    .eq('connection_status', 'connected')
    .single();

  if (!conn) {
    return { success: false, error: 'No active WhatsApp Business Account connected.' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name')
    .eq('id', user.id)
    .single();

  const token = decrypt(conn.encrypted_access_token);
  const templateKey: WabaTemplateKey =
    (parsed.data.templateName as WabaTemplateKey) || 'upcoming_payment';

  const creatorName = profile?.full_name || profile?.business_name || 'Creator Studio';
  const params = buildWabaTemplateParameters(templateKey, {
    brandName: 'Test Brand Partner',
    milestoneName: 'Sample Collaboration Milestone',
    amountFormatted: '15,000',
    dueDate: new Date().toLocaleDateString('en-GB'),
    invoiceNumber: 'INV-TEST-001',
    creatorName,
  });

  const sendResult = await sendWabaTemplateMessage({
    phoneNumberId: conn.phone_number_id,
    accessToken: token,
    to: parsed.data.recipientPhone,
    templateName: templateKey,
    bodyParameters: params,
  });

  if (!sendResult.success) {
    return {
      success: false,
      error: sendResult.error || 'Failed to send test message via Meta Cloud API.',
    };
  }

  return {
    success: true,
    messageId: sendResult.messageId,
  };
}

/**
 * Updates quiet hours, auto-send, and fallback preferences for creator's WABA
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

  const { error } = await supabase
    .from('creator_waba_connections')
    .update({
      settings: newSettings,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: 'Failed to update reminder settings.' };
  }

  revalidatePath('/settings/integrations/whatsapp');
  return { success: true };
}

/**
 * Disconnects the creator's WABA account without destroying deal or milestone history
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

  const { error } = await supabase
    .from('creator_waba_connections')
    .update({
      connection_status: 'disconnected',
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: 'Failed to disconnect WhatsApp account.' };
  }

  revalidatePath('/settings/integrations/whatsapp');
  revalidatePath('/settings');
  return { success: true };
}

/**
 * Retries a failed WhatsApp reminder from the message activity ledger
 */
export async function retryFailedReminderAction(
  logId: string
): Promise<{ success: boolean; error?: string }> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(logId);
  if (!idValidation.success) {
    return { success: false, error: 'Invalid Log ID format.' };
  }
  const cleanLogId = idValidation.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const rl = await rateLimitWaba(user.id);
  if (!rl.success) {
    return { success: false, error: 'Too many retry requests. Please wait a minute.' };
  }

  const { data: log } = await supabase
    .from('whatsapp_reminder_logs')
    .select('*')
    .eq('id', cleanLogId)
    .eq('user_id', user.id)
    .single();

  if (!log) {
    return { success: false, error: 'Reminder log not found.' };
  }

  const { data: conn } = await supabase
    .from('creator_waba_connections')
    .select('*')
    .eq('user_id', user.id)
    .eq('connection_status', 'connected')
    .single();

  if (!conn) {
    return { success: false, error: 'No active WhatsApp Business connection available.' };
  }

  const token = decrypt(conn.encrypted_access_token);
  const templateKey = log.template_name as WabaTemplateKey;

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
    const prof = (deal as { profiles?: { full_name?: string; business_name?: string } | null })?.profiles;
    creatorName = prof?.full_name || prof?.business_name || 'Creator';
  }

  const brandName = log.brand_name || 'Brand Partner';
  const milestoneName = milestone?.custom_label || milestone?.label || 'Milestone';
  const amountFormatted = milestone?.amount_paise
    ? (milestone.amount_paise / 100).toLocaleString('en-IN')
    : '0';

  const params = buildWabaTemplateParameters(templateKey, {
    brandName,
    milestoneName,
    amountFormatted,
    dueDate: milestone?.due_date,
    creatorName,
  });

  const sendResult = await sendWabaTemplateMessage({
    phoneNumberId: conn.phone_number_id,
    accessToken: token,
    to: log.recipient_phone,
    templateName: log.template_name,
    bodyParameters: params,
  });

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
    .eq('id', cleanLogId);

  revalidatePath('/settings/integrations/whatsapp/activity');

  return {
    success: sendResult.success,
    error: sendResult.error,
  };
}
