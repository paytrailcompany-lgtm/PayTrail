import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { logger } from '@/lib/logger';
import {
  sendWhatsAppTextMessage,
  sendWhatsAppInteractiveButtons,
  downloadWhatsAppMedia,
} from './client';
import { extractDealFromMessage } from '@/lib/ai/whatsapp-extractor';
import { type ExtractedDealData } from '@/lib/validations/whatsapp';
import { PRICING_PLANS, normalizePlanId } from '@/lib/plans';
import { rupeesToPaise } from '@/lib/utils';
import { handleInboundVerificationMessage } from './verification-handler';
import { hashIdentifierForSuppression } from '@/lib/dpdp/hashing';

export interface MetaWhatsAppMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string; // 'text' | 'audio' | 'voice' | 'interactive'
  text?: { body: string };
  audio?: { id: string; mime_type?: string };
  voice?: { id: string; mime_type?: string };
  interactive?: {
    type: string;
    button_reply?: { id: string; title: string };
  };
}

/**
 * Normalizes phone number into E.164 format (+919876543210)
 */
export function normalizePhoneNumber(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  return digits.startsWith('+') ? digits : `+${digits}`;
}

/**
 * Handles incoming WhatsApp messages from creators
 */
export async function processIncomingWhatsAppMessage(
  message: MetaWhatsAppMessage
): Promise<{ success: boolean; action?: string; error?: string }> {
  const rawSender = message.from;
  if (!rawSender) return { success: false, error: 'Missing sender phone' };

  const phone = normalizePhoneNumber(rawSender);

  // 1. Intercept Inbound Phone Verification Messages ("VERIFY <CODE>")
  const rawTextBody = message.text?.body?.trim();
  if (rawTextBody && /^VERIFY(\s+[A-Z0-9]{5,10})?$/i.test(rawTextBody)) {
    return handleInboundVerificationMessage({
      senderPhone: phone,
      textBody: rawTextBody,
      messageId: message.id,
    });
  }

  const supabase = createServiceClient();
  const textBody = message.text?.body?.trim().toUpperCase();

  // 2. Handle WhatsApp Opt-Out / Compliance ("STOP" / "START") for any sender (Creator OR Brand Contact)
  if (textBody === 'STOP') {
    const phoneHash = hashIdentifierForSuppression(phone);
    const nowIso = new Date().toISOString();

    // 2a. Check & update creator WhatsApp account if present
    await supabase
      .from('creator_whatsapp_accounts')
      .update({ is_opted_out: true, updated_at: nowIso })
      .eq('phone', phone);

    // 2b. Check & update brand contact records matching this phone
    try {
      const contactsBuilder = supabase.from('contacts');
      if (contactsBuilder && typeof contactsBuilder.update === 'function') {
        const updateChain = contactsBuilder.update({
          is_opted_out: true,
          opted_out_at: nowIso,
          opt_out_reason: 'whatsapp_stop',
          opt_out_channel: 'whatsapp_stop',
          updated_at: nowIso,
        });
        if (updateChain && typeof updateChain.eq === 'function') {
          await updateChain.eq('phone', phone);
        }
      }
    } catch (err) {
      logger.error('Error updating contacts on WhatsApp STOP', { error: err });
    }

    // 2c. Add to Global Suppression List (privacy-preserving hashed entry)
    try {
      const suppBuilder = supabase.from('global_suppression_list');
      if (suppBuilder && typeof suppBuilder.upsert === 'function') {
        await suppBuilder.upsert(
          {
            identifier_hash: phoneHash,
            identifier_type: 'phone',
            reason: 'user_opt_out',
            source: 'whatsapp_stop',
            suppressed_at: nowIso,
          },
          { onConflict: 'identifier_hash' }
        );
      }
    } catch (err) {
      logger.error('Error recording suppression on WhatsApp STOP', { error: err });
    }

    await sendWhatsAppTextMessage(
      phone,
      'You have been unsubscribed from PayTrail notifications and payment reminders. No further messages will be sent to this number. Reply START anytime to re-enable.'
    );
    return { success: true, action: 'opted_out' };
  }

  if (textBody === 'START') {
    const phoneHash = hashIdentifierForSuppression(phone);
    const nowIso = new Date().toISOString();

    await supabase
      .from('creator_whatsapp_accounts')
      .update({ is_opted_out: false, updated_at: nowIso })
      .eq('phone', phone);

    try {
      const contactsBuilder = supabase.from('contacts');
      if (contactsBuilder && typeof contactsBuilder.update === 'function') {
        const updateChain = contactsBuilder.update({
          is_opted_out: false,
          opted_out_at: null,
          opt_out_reason: null,
          opt_out_channel: null,
          updated_at: nowIso,
        });
        if (updateChain && typeof updateChain.eq === 'function') {
          await updateChain.eq('phone', phone);
        }
      }
    } catch (err) {
      logger.error('Error updating contacts on WhatsApp START', { error: err });
    }

    try {
      const suppBuilder = supabase.from('global_suppression_list');
      if (suppBuilder && typeof suppBuilder.delete === 'function') {
        const delChain = suppBuilder.delete();
        if (delChain && typeof delChain.eq === 'function') {
          await delChain.eq('identifier_hash', phoneHash);
        }
      }
    } catch (err) {
      logger.error('Error removing suppression on WhatsApp START', { error: err });
    }

    await sendWhatsAppTextMessage(
      phone,
      'You have re-subscribed to PayTrail notifications! If you are a creator, send any voice note or text to log a deal.'
    );
    return { success: true, action: 'opted_in' };
  }

  // 3. Identify Creator by Phone Number
  const { data: account, error: accountError } = await supabase
    .from('creator_whatsapp_accounts')
    .select('id, user_id, is_verified, is_opted_out')
    .eq('phone', phone)
    .maybeSingle();

  if (accountError) {
    logger.error('Error looking up WhatsApp account', { error: accountError });
  }

  // 4. Handle Unlinked / Unverified Phone Numbers
  if (!account || !account.is_verified) {
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online').replace(/\/$/, '');
    await sendWhatsAppTextMessage(
      phone,
      `👋 Welcome to PayTrail!\n\nThis WhatsApp number is not yet linked to an active creator account.\n\nTo log brand deals using voice notes, please link your phone number in Settings:\n${appUrl}/settings/whatsapp`
    );
    return { success: true, action: 'unlinked_notice_sent' };
  }

  if (account.is_opted_out) {
    return { success: true, action: 'ignored_opted_out' };
  }

  // 4. Handle Interactive Quick-Reply Confirmation / Cancellation
  const buttonReplyId = message.interactive?.button_reply?.id;

  // Also support textual "SAVE" or "CANCEL" replies
  const isTextConfirm = textBody === 'SAVE' || textBody === 'YES';
  const isTextCancel = textBody === 'CANCEL' || textBody === 'NO';

  if (buttonReplyId || isTextConfirm || isTextCancel) {
    let sessionId: string | null = null;

    if (buttonReplyId?.startsWith('CONFIRM_DEAL_')) {
      sessionId = buttonReplyId.replace('CONFIRM_DEAL_', '');
    } else if (buttonReplyId?.startsWith('CANCEL_DEAL_')) {
      sessionId = buttonReplyId.replace('CANCEL_DEAL_', '');
    } else if (isTextConfirm || isTextCancel) {
      // Find latest pending session for this user
      const { data: latestPending } = await supabase
        .from('whatsapp_deal_sessions')
        .select('id')
        .eq('user_id', account.user_id)
        .eq('status', 'pending_confirmation')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      sessionId = latestPending?.id || null;
    }

    if (sessionId) {
      const isConfirmed =
        buttonReplyId?.startsWith('CONFIRM_DEAL_') || isTextConfirm;

      return handleSessionDecision({
        supabase,
        sessionId,
        userId: account.user_id,
        phone,
        isConfirmed,
      });
    }
  }

  // 5. Monthly Voice Deal Quota Check
  const configuredOwnerId = process.env.OWNER_USER_ID?.trim();
  const isOwner = Boolean(configuredOwnerId && account.user_id === configuredOwnerId);

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', account.user_id)
    .single();

  const planId = normalizePlanId(profile?.plan);
  const planLimits = PRICING_PLANS[planId].limits;
  const quota = isOwner ? 999999 : planLimits.whatsappVoiceDealsPerMonth;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online';

  if (!isOwner && quota <= 0) {
    await sendWhatsAppTextMessage(
      phone,
      `🎙️ WhatsApp Voice Logging is available on Basic & Pro plans.\n\nYour current tier (${PRICING_PLANS[planId].name}) does not include voice deal extraction.\n\nUpgrade your plan to unlock: ${appUrl}/checkout?plan=basic`
    );
    return { success: true, action: 'quota_blocked_free_tier' };
  }

  // Count deals logged this month
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const { count: sessionCount } = await supabase
    .from('whatsapp_deal_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', account.user_id)
    .gte('created_at', startOfMonth.toISOString());

  if (!isOwner && sessionCount !== null && sessionCount >= quota) {
    await sendWhatsAppTextMessage(
      phone,
      `⚠️ Monthly Voice Deal Limit Reached\n\nYou have used your ${quota} voice deal logs for this month on the ${PRICING_PLANS[planId].name} plan.\n\nUpgrade to Pro for ${PRICING_PLANS.pro.limits.whatsappVoiceDealsPerMonth} logs/month at ${appUrl}/checkout?plan=pro`
    );
    return { success: true, action: 'monthly_quota_exceeded' };
  }

  // 6. Extract Deal Information from Audio Voice Note or Text Message
  const textContent: string | undefined = message.text?.body;
  let audioBuffer: Buffer | undefined;
  let mimeType: string | undefined;

  const audioObj = message.audio || message.voice;
  if (audioObj?.id) {
    const downloaded = await downloadWhatsAppMedia(audioObj.id);
    if (!downloaded) {
      await sendWhatsAppTextMessage(
        phone,
        '⚠️ Could not process your voice note. Please try recording again, or type your deal details.'
      );
      return { success: false, error: 'Media download failed' };
    }
    audioBuffer = downloaded.buffer;
    mimeType = downloaded.mimeType;
  }

  if (!textContent && !audioBuffer) {
    return { success: false, error: 'Unsupported message type' };
  }

  // Send immediate acknowledgment
  await sendWhatsAppTextMessage(phone, '🎧 Processing your deal note with PayTrail AI...');

  // Perform Gemini extraction
  const extraction = await extractDealFromMessage({
    text: textContent,
    audioBuffer,
    mimeType,
  });

  // Free audio buffer from memory immediately (do NOT persist audio binary)
  audioBuffer = undefined;

  const extracted = extraction.data;

  // 7. Store Inactive Pending Session (Never auto-creates deal without confirmation)
  const { data: session, error: sessionError } = await supabase
    .from('whatsapp_deal_sessions')
    .insert({
      user_id: account.user_id,
      phone,
      session_type: message.audio || message.voice ? 'voice_deal' : 'text_deal',
      extracted_data: extracted,
      transcript_snippet: extraction.transcriptSnippet.slice(0, 200),
      status: 'pending_confirmation',
    })
    .select('id')
    .single();

  if (sessionError || !session) {
    logger.error('Failed to save whatsapp deal session', { error: sessionError });
    await sendWhatsAppTextMessage(
      phone,
      'Something went wrong preparing your deal draft. Please try again in a moment.'
    );
    return { success: false, error: 'Session save failure' };
  }

  // 8. Build Friendly Summary & Interactive Confirmation Prompt
  const brandDisplay = extracted.brandName || '⚠️ Unknown Brand';
  const amountDisplay = extracted.amountRupees
    ? `₹${extracted.amountRupees.toLocaleString('en-IN')}`
    : '⚠️ Amount not specified';
  const deliverablesDisplay = extracted.deliverables || 'Deliverables to be added';
  const termsDisplay = extracted.paymentTermsDays !== null
    ? `Net ${extracted.paymentTermsDays} days`
    : 'Net 30 days (standard)';

  const summaryText = `📝 Deal Detected:\n• Brand: ${brandDisplay}\n• Amount: ${amountDisplay}\n• Deliverables: ${deliverablesDisplay}\n• Terms: ${termsDisplay}\n• Status: Draft\n\nPlease confirm to save this deal to your dashboard:`;

  await sendWhatsAppInteractiveButtons(phone, summaryText, [
    {
      id: `CONFIRM_DEAL_${session.id}`,
      title: 'Save Deal',
    },
    {
      id: `CANCEL_DEAL_${session.id}`,
      title: 'Cancel',
    },
  ]);

  return { success: true, action: 'confirmation_requested' };
}

/**
 * Processes creator confirmation or cancellation decision
 */
async function handleSessionDecision(params: {
  supabase: ReturnType<typeof createServiceClient>;
  sessionId: string;
  userId: string;
  phone: string;
  isConfirmed: boolean;
}): Promise<{ success: boolean; action: string }> {
  const { supabase, sessionId, userId, phone, isConfirmed } = params;

  // Query session
  const { data: session, error } = await supabase
    .from('whatsapp_deal_sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .eq('status', 'pending_confirmation')
    .maybeSingle();

  if (error || !session) {
    await sendWhatsAppTextMessage(
      phone,
      'This deal confirmation session has expired or was already completed.'
    );
    return { success: true, action: 'session_expired' };
  }

  if (!isConfirmed) {
    await supabase
      .from('whatsapp_deal_sessions')
      .update({ status: 'cancelled' })
      .eq('id', sessionId);

    await sendWhatsAppTextMessage(phone, '❌ Deal discarded. Nothing was saved.');
    return { success: true, action: 'deal_cancelled' };
  }

  // Proceed with Deal Creation
  const extracted = session.extracted_data as ExtractedDealData;

  const brandName = (extracted.brandName || 'Sponsor Brand').trim();
  const safeAmountRupees = extracted.amountRupees && extracted.amountRupees > 0 ? extracted.amountRupees : 0;
  // Deals table requires total_amount_paise > 0. If unknown, set minimal 100 paise (₹1) as placeholder.
  const totalPaise = safeAmountRupees > 0 ? rupeesToPaise(safeAmountRupees) : 100;
  const paymentTermsDays = extracted.paymentTermsDays || 30;

  // 1. Find or create brand scoped strictly to this user's own brands or seeded platform brands (created_by IS NULL)
  let brandId: string | null = null;
  const { data: userOwnedBrand } = await supabase
    .from('brands')
    .select('id')
    .eq('created_by', userId)
    .ilike('name', brandName)
    .limit(1)
    .maybeSingle();

  if (userOwnedBrand) {
    brandId = userOwnedBrand.id;
  } else {
    const { data: platformBrand } = await supabase
      .from('brands')
      .select('id')
      .is('created_by', null)
      .ilike('name', brandName)
      .limit(1)
      .maybeSingle();

    if (platformBrand) {
      brandId = platformBrand.id;
    } else {
      const { data: newBrand } = await supabase
        .from('brands')
        .insert({
          name: brandName,
          category: 'Creator Sponsor',
          created_by: userId,
        })
        .select('id')
        .single();

      brandId = newBrand ? newBrand.id : null;
    }
  }

  if (!brandId) {
    logger.error('No valid brand ID found or created for deal from WhatsApp');
    await sendWhatsAppTextMessage(phone, 'Failed to link brand for this deal. Please try again.');
    return { success: false, action: 'brand_init_failed' };
  }

  const today = new Date().toISOString().split('T')[0];
  const dueDate =
    extracted.dueDate ||
    new Date(Date.now() + paymentTermsDays * 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];

  const dealNotes = safeAmountRupees === 0
    ? '[Draft logged via WhatsApp] Deal amount was not detected and must be updated.'
    : (extracted.notes || null);

  // 2. Insert Deal (Status: DRAFT)
  const { data: deal, error: dealError } = await supabase
    .from('deals')
    .insert({
      user_id: userId,
      brand_id: brandId,
      campaign_name: `${brandName} Sponsorship`,
      deliverables: extracted.deliverables || 'Campaign Deliverables',
      total_amount_paise: totalPaise,
      currency: 'INR',
      payment_terms_days: paymentTermsDays,
      status: 'draft', // MUST be draft
      notes: dealNotes,
      deal_date: today,
    })
    .select('id')
    .single();

  if (dealError || !deal) {
    logger.error('Failed to create deal from WhatsApp', { error: dealError });
    await sendWhatsAppTextMessage(phone, 'Failed to save deal to database. Please try again.');
    return { success: false, action: 'deal_create_failed' };
  }

  // 3. Insert Milestone
  await supabase.from('milestones').insert({
    deal_id: deal.id,
    label: 'on_completion',
    custom_label: 'Campaign Delivery',
    amount_paise: totalPaise,
    due_date: dueDate,
    status: 'pending',
    paid_amount_paise: 0,
  });

  // 4. Update session
  await supabase
    .from('whatsapp_deal_sessions')
    .update({
      status: 'confirmed',
      created_deal_id: deal.id,
    })
    .eq('id', sessionId);

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://www.paytrail.online').replace(/\/$/, '');
  await sendWhatsAppTextMessage(
    phone,
    `🎉 Deal created successfully as Draft!\n\nView and manage it on your dashboard:\n${appUrl}/deals/${deal.id}`
  );

  return { success: true, action: 'deal_created' };
}
