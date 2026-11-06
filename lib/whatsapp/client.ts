import 'server-only';
import { logger } from '@/lib/logger';

export interface WhatsAppSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  mock?: boolean;
}

export interface WhatsAppButton {
  id: string; // e.g. "CONFIRM_DEAL_123"
  title: string; // max 20 chars, e.g. "Save Deal"
}

/**
 * Sends a plain text message to a WhatsApp user via Meta Graph API v21.0
 */
export async function sendWhatsAppTextMessage(
  to: string,
  text: string
): Promise<WhatsAppSendResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  // In test / development mode without live Meta credentials
  if (!token || token.includes('placeholder') || !phoneNumberId || process.env.NODE_ENV === 'test') {
    return {
      success: true,
      messageId: `simulated-wa-${Date.now()}`,
      mock: true,
    };
  }

  const cleanPhone = to.replace(/[^0-9]/g, '');

  try {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanPhone,
          type: 'text',
          text: {
            preview_url: false,
            body: text,
          },
        }),
      }
    );

    const json = await response.json();

    if (!response.ok) {
      logger.error('WhatsApp API text send error', { status: response.status, json });
      return {
        success: false,
        error: json.error?.message || 'Failed to send WhatsApp message',
      };
    }

    return {
      success: true,
      messageId: json.messages?.[0]?.id,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown network failure';
    logger.error('WhatsApp API dispatch exception', { err });
    return { success: false, error: errorMsg };
  }
}

/**
 * Sends an interactive message with Quick Reply buttons (e.g. Save / Cancel)
 */
export async function sendWhatsAppInteractiveButtons(
  to: string,
  bodyText: string,
  buttons: WhatsAppButton[]
): Promise<WhatsAppSendResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || token.includes('placeholder') || !phoneNumberId || process.env.NODE_ENV === 'test') {
    return {
      success: true,
      messageId: `simulated-wa-interactive-${Date.now()}`,
      mock: true,
    };
  }

  const cleanPhone = to.replace(/[^0-9]/g, '');

  try {
    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: cleanPhone,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: {
          text: bodyText,
        },
        action: {
          buttons: buttons.slice(0, 3).map((b) => ({
            type: 'reply',
            reply: {
              id: b.id,
              title: b.title.slice(0, 20), // WhatsApp enforces max 20 characters per button title
            },
          })),
        },
      },
    };

    const response = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }
    );

    const json = await response.json();

    if (!response.ok) {
      logger.error('WhatsApp API interactive send error', { status: response.status, json });
      // Fallback to plain text if interactive button template fails
      return sendWhatsAppTextMessage(
        to,
        `${bodyText}\n\nReply with "SAVE" to confirm or "CANCEL" to abort.`
      );
    }

    return {
      success: true,
      messageId: json.messages?.[0]?.id,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown network failure';
    logger.error('WhatsApp interactive message exception', { err });
    return { success: false, error: errorMsg };
  }
}

/**
 * Downloads voice note or audio media into memory buffer.
 * Enforces a strict 10MB limit and 15-second timeout.
 * Never persists audio to disk or permanent storage.
 */
export async function downloadWhatsAppMedia(
  mediaId: string,
  maxSizeBytes: number = 10 * 1024 * 1024
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;

  if (!token || token.includes('placeholder')) {
    logger.error('WHATSAPP_ACCESS_TOKEN is missing for media retrieval');
    return null;
  }

  try {
    // 1. Get media URL from Graph API
    const metaRes = await fetch(`https://graph.facebook.com/v21.0/${mediaId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!metaRes.ok) {
      logger.error('Failed to get WhatsApp media URL', { status: metaRes.status });
      return null;
    }

    const metaJson = await metaRes.json();
    const downloadUrl = metaJson.url;
    const mimeType = metaJson.mime_type || 'audio/ogg';

    if (!downloadUrl) {
      logger.error('No download URL returned by WhatsApp Graph API');
      return null;
    }

    // 2. Stream audio into memory buffer with size limit
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const mediaRes = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!mediaRes.ok) {
      logger.error('Failed to download media binary from Meta CDN', { status: mediaRes.status });
      return null;
    }

    const arrayBuffer = await mediaRes.arrayBuffer();
    if (arrayBuffer.byteLength > maxSizeBytes) {
      logger.warn('WhatsApp media exceeded maximum size limit', {
        bytes: arrayBuffer.byteLength,
        maxSizeBytes,
      });
      return null;
    }

    const buffer = Buffer.from(arrayBuffer);
    return { buffer, mimeType };
  } catch (err) {
    logger.error('Exception downloading WhatsApp audio media', { err });
    return null;
  }
}
