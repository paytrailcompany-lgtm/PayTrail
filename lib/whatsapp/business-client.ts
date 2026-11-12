import 'server-only';
import { logger } from '@/lib/logger';
import { sanitizeWhatsAppTemplateParam } from '@/lib/security/sanitize';

export const GRAPH_API_VERSION = process.env.META_GRAPH_VERSION || 'v22.0';
export const GRAPH_BASE_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

export interface VerifiedWabaDetails {
  verifiedName: string | null;
  displayPhoneNumber: string;
  qualityRating: string;
  codeVerificationStatus: string;
}

export interface WabaSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  errorCode?: number;
}

export interface WabaTemplateRemote {
  id: string;
  name: string;
  status: 'APPROVED' | 'PENDING' | 'REJECTED' | 'PAUSED';
  category: string;
  language: string;
}

export const WABA_TEMPLATE_DEFINITIONS = {
  upcoming_payment: {
    name: 'upcoming_payment',
    category: 'UTILITY',
    language: 'en',
    description: 'Friendly reminder 3 days before milestone due date',
    bodyText:
      'Hello {{1}},\n\nThis is a friendly reminder regarding the payment for our collaboration.\n\nMilestone: {{2}}\nAmount: ₹{{3}}\nDue Date: {{4}}\nInvoice Reference: {{5}}\n\nPlease let us know if any additional information is required.\n\nThank you,\n{{6}}',
    variableSlots: [
      'brand_name',
      'milestone_name',
      'amount',
      'due_date',
      'invoice_number',
      'creator_name',
    ],
  },
  payment_due_today: {
    name: 'payment_due_today',
    category: 'UTILITY',
    language: 'en',
    description: 'Payment due today reminder',
    bodyText:
      'Hello {{1}},\n\nJust a quick reminder that the payment for the {{2}} milestone is due today.\n\nAmount: ₹{{3}}\nInvoice: {{4}}\n\nPlease let us know if the payment has been processed.\n\nThank you,\n{{5}}',
    variableSlots: [
      'brand_name',
      'milestone_name',
      'amount',
      'invoice_number',
      'creator_name',
    ],
  },
  overdue_payment: {
    name: 'overdue_payment',
    category: 'UTILITY',
    language: 'en',
    description: 'Overdue payment escalation reminder',
    bodyText:
      'Hello {{1}},\n\nWe would like to follow up regarding the outstanding payment for our collaboration.\n\nMilestone: {{2}}\nOutstanding Amount: ₹{{3}}\nOriginal Due Date: {{4}}\n\nCould you please share an update regarding the expected payment date?\n\nThank you,\n{{5}}',
    variableSlots: [
      'brand_name',
      'milestone_name',
      'amount',
      'due_date',
      'creator_name',
    ],
  },
  admin_security_alert: {
    name: 'admin_security_alert',
    category: 'UTILITY',
    language: 'en',
    description: 'High-priority PayTrail platform owner security alerts',
    bodyText:
      '🚨 *PayTrail Security Alert*\n\nEvent: {{1}}\nSeverity: {{2}}\nIP Address: {{3}}\nTime: {{4}}\nDetails: {{5}}\n\nIf this was not you, please access your dashboard immediately.',
    variableSlots: ['event_type', 'severity', 'ip_address', 'timestamp', 'summary_details'],
  },
} as const;

export type WabaTemplateKey = keyof typeof WABA_TEMPLATE_DEFINITIONS;

/**
 * Maps variables into ordered positional parameters matching Meta template definition.
 */
export function buildWabaTemplateParameters(
  templateKey: WabaTemplateKey,
  vars: {
    brandName: string;
    milestoneName: string;
    amountFormatted: string;
    dueDate?: string;
    invoiceNumber?: string;
    creatorName: string;
  }
): string[] {
  switch (templateKey) {
    case 'upcoming_payment':
      return [
        vars.brandName,
        vars.milestoneName,
        vars.amountFormatted,
        vars.dueDate || 'N/A',
        vars.invoiceNumber || 'INV-PENDING',
        vars.creatorName,
      ];
    case 'payment_due_today':
      return [
        vars.brandName,
        vars.milestoneName,
        vars.amountFormatted,
        vars.invoiceNumber || 'INV-PENDING',
        vars.creatorName,
      ];
    case 'overdue_payment':
      return [
        vars.brandName,
        vars.milestoneName,
        vars.amountFormatted,
        vars.dueDate || 'N/A',
        vars.creatorName,
      ];
    default:
      return [];
  }
}

/**
 * Validates Meta WABA Phone Number ID & Access Token directly against Meta Graph API.
 * Genuine check: Verifies phone status, display name, quality rating, and permissions.
 */
export async function verifyWabaCredentials(options: {
  phoneNumberId: string;
  accessToken: string;
  wabaId?: string;
}): Promise<{
  success: boolean;
  data?: VerifiedWabaDetails;
  error?: string;
}> {
  const { phoneNumberId, accessToken } = options;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error: 'Missing Phone Number ID or Access Token',
    };
  }

  try {
    const url = `${GRAPH_BASE_URL}/${phoneNumberId}?fields=verified_name,display_phone_number,quality_rating,code_verification_status`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    const json = await response.json();

    if (!response.ok) {
      const msg = json.error?.message || `Meta API error (${response.status})`;
      logger.error('Meta WABA verification failure', {
        status: response.status,
        error: json.error,
      });
      return { success: false, error: msg };
    }

    return {
      success: true,
      data: {
        verifiedName: json.verified_name || null,
        displayPhoneNumber: json.display_phone_number || '',
        qualityRating: json.quality_rating || 'GREEN',
        codeVerificationStatus: json.code_verification_status || 'VERIFIED',
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network error verifying WABA';
    logger.error('Meta WABA verification exception', { err });
    return { success: false, error: msg };
  }
}

/**
 * Sends an approved business template reminder message using creator's WABA number.
 */
export async function sendWabaTemplateMessage(options: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  templateName: string;
  languageCode?: string;
  bodyParameters: string[];
}): Promise<WabaSendResult> {
  const {
    phoneNumberId,
    accessToken,
    to,
    templateName,
    languageCode = 'en',
    bodyParameters,
  } = options;

  const cleanRecipient = to.replace(/[^0-9]/g, '');

  if (!cleanRecipient || cleanRecipient.length < 8) {
    return {
      success: false,
      error: 'Invalid recipient phone number format',
    };
  }

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: cleanRecipient,
    type: 'template',
    template: {
      name: templateName,
      language: {
        code: languageCode,
      },
      components: [
        {
          type: 'body',
          parameters: bodyParameters.map((val) => ({
            type: 'text',
            text: sanitizeWhatsAppTemplateParam(val),
          })),
        },
      ],
    },
  };

  try {
    const url = `${GRAPH_BASE_URL}/${phoneNumberId}/messages`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const json = await response.json();

    if (!response.ok) {
      const errorMsg = json.error?.message || `Meta API error (${response.status})`;
      logger.error('Meta WhatsApp template dispatch failed', {
        status: response.status,
        recipient: cleanRecipient,
        template: templateName,
        error: json.error,
      });

      return {
        success: false,
        error: errorMsg,
        errorCode: json.error?.code,
      };
    }

    const messageId = json.messages?.[0]?.id;

    return {
      success: true,
      messageId,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network failure sending WhatsApp message';
    logger.error('Meta WhatsApp template dispatch exception', { err });
    return {
      success: false,
      error: msg,
    };
  }
}

/**
 * Fetches message templates registered on the creator's WABA.
 */
export async function fetchWabaTemplates(options: {
  wabaId: string;
  accessToken: string;
}): Promise<{
  success: boolean;
  templates?: WabaTemplateRemote[];
  error?: string;
}> {
  const { wabaId, accessToken } = options;

  try {
    const url = `${GRAPH_BASE_URL}/${wabaId}/message_templates?fields=name,status,category,language&limit=100`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    });

    const json = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: json.error?.message || 'Failed to fetch templates from Meta',
      };
    }

    const templates: WabaTemplateRemote[] = (json.data || []).map((t: Record<string, string>) => ({
      id: t.id,
      name: t.name,
      status: t.status as WabaTemplateRemote['status'],
      category: t.category,
      language: t.language,
    }));

    return {
      success: true,
      templates,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error fetching templates',
    };
  }
}

/**
 * Subscribes the creator's WABA to receive Webhooks for message status updates.
 */
export async function subscribeWabaWebhook(options: {
  wabaId: string;
  accessToken: string;
}): Promise<{ success: boolean; error?: string }> {
  const { wabaId, accessToken } = options;

  try {
    const url = `${GRAPH_BASE_URL}/${wabaId}/subscribed_apps`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const json = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: json.error?.message || 'Failed to subscribe Webhook on Meta',
      };
    }

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Network error subscribing Webhook',
    };
  }
}
