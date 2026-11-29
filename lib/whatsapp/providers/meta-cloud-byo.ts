import 'server-only';
import { logger } from '@/lib/logger';
import { sanitizeWhatsAppTemplateParam } from '@/lib/security/sanitize';
import {
  GRAPH_BASE_URL,
  type IWhatsAppProvider,
  type TokenInspectionResult,
  type WhatsAppSendResult,
  type WhatsAppTemplateDefinition,
  type WhatsAppTemplateSendPayload,
  type WhatsAppQualityRating,
} from '../types';
import { TEMPLATE_EXAMPLES } from '../templates';

/**
 * Meta Cloud API Direct BYO Provider
 *
 * Calls Meta Graph API v22.0 directly using creator's System User token.
 * Outbound requests are strictly restricted to graph.facebook.com with timeouts.
 * Never logs or prints secrets in errors or telemetry.
 */
export class MetaCloudByoProvider implements IWhatsAppProvider {
  readonly providerId = 'meta_cloud_byo';

  /**
   * Verifies Phone Number ID and Access Token against Meta Graph API.
   * Fetches verified business name, display phone number, and quality rating.
   */
  async verifyCredentials(credentials: {
    phoneNumberId: string;
    accessToken: string;
    wabaId?: string;
  }): Promise<{
    success: boolean;
    displayPhoneNumber?: string;
    verifiedName?: string | null;
    qualityRating?: WhatsAppQualityRating;
    error?: string;
  }> {
    const { phoneNumberId, accessToken } = credentials;

    if (!phoneNumberId || !accessToken) {
      return { success: false, error: 'Phone Number ID and Access Token are required' };
    }

    // SSRF Guard: Strict format validation on Phone Number ID (only digits allowed)
    if (!/^\d{5,30}$/.test(phoneNumberId.trim())) {
      return { success: false, error: 'Invalid Phone Number ID format (digits only)' };
    }

    try {
      const cleanPhoneId = phoneNumberId.trim();
      const url = `${GRAPH_BASE_URL}/${cleanPhoneId}?fields=verified_name,display_phone_number,quality_rating,code_verification_status`;

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken.trim()}`,
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000), // 10-second network timeout
      });

      const json = await response.json();

      if (!response.ok) {
        const errorMsg = json.error?.message || `Meta API verification failure (${response.status})`;
        logger.error('Meta WABA verification failure', {
          status: response.status,
          errorCode: json.error?.code,
          phoneId: cleanPhoneId,
        });
        return { success: false, error: errorMsg };
      }

      return {
        success: true,
        displayPhoneNumber: json.display_phone_number || '',
        verifiedName: json.verified_name || null,
        qualityRating: (json.quality_rating as WhatsAppQualityRating) || 'GREEN',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error communicating with Meta';
      logger.error('Meta WABA verification exception', { error: msg });
      return { success: false, error: msg };
    }
  }

  /**
   * Inspects a token via Meta's debug_token endpoint.
   * Determines whether a token is permanent (System User) or temporary, and checks scopes.
   */
  async inspectToken(credentials: {
    accessToken: string;
    appId: string;
    appSecret: string;
  }): Promise<TokenInspectionResult> {
    const { accessToken, appId, appSecret } = credentials;

    if (!accessToken || !appId || !appSecret) {
      return {
        isValid: false,
        isPermanent: false,
        expiresAt: 0,
        scopes: [],
        hasRequiredMessagingScope: false,
        hasRequiredManagementScope: false,
        error: 'Access Token, App ID, and App Secret are all required for token inspection',
      };
    }

    // Strict validation
    if (!/^\d{5,30}$/.test(appId.trim())) {
      return {
        isValid: false,
        isPermanent: false,
        expiresAt: 0,
        scopes: [],
        hasRequiredMessagingScope: false,
        hasRequiredManagementScope: false,
        error: 'Invalid App ID format (numeric digits only)',
      };
    }

    try {
      const inputToken = encodeURIComponent(accessToken.trim());
      const appToken = `${encodeURIComponent(appId.trim())}|${encodeURIComponent(appSecret.trim())}`;
      const url = `${GRAPH_BASE_URL}/debug_token?input_token=${inputToken}&access_token=${appToken}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      });

      const json = await response.json();

      if (!response.ok || !json.data) {
        const errorMsg = json.error?.message || 'Meta token introspection failed';
        return {
          isValid: false,
          isPermanent: false,
          expiresAt: 0,
          scopes: [],
          hasRequiredMessagingScope: false,
          hasRequiredManagementScope: false,
          error: errorMsg,
        };
      }

      const data = json.data;
      const isValid = Boolean(data.is_valid);
      const expiresAt = typeof data.expires_at === 'number' ? data.expires_at : 0;
      const scopes = Array.isArray(data.scopes) ? data.scopes : [];

      const hasRequiredMessagingScope = scopes.includes('whatsapp_business_messaging');
      const hasRequiredManagementScope = scopes.includes('whatsapp_business_management');

      // In Meta Graph API, expires_at === 0 denotes a permanent (never-expiring) System User token
      const isPermanent = expiresAt === 0;

      let warning: string | undefined;
      const nowSec = Math.floor(Date.now() / 1000);

      if (!isPermanent && expiresAt > 0) {
        const remainingHours = Math.round((expiresAt - nowSec) / 3600);
        if (remainingHours <= 36) {
          warning = `Warning: This token expires in ~${Math.max(1, remainingHours)} hours. Temporary tokens will stop sending reminders upon expiry. Please generate a Permanent System User Token in Meta Business Settings.`;
        }
      }

      if (isValid && (!hasRequiredMessagingScope || !hasRequiredManagementScope)) {
        warning = `Warning: Token is missing required WhatsApp permissions (${[
          !hasRequiredMessagingScope ? 'whatsapp_business_messaging' : null,
          !hasRequiredManagementScope ? 'whatsapp_business_management' : null,
        ]
          .filter(Boolean)
          .join(', ')}).`;
      }

      return {
        isValid,
        isPermanent,
        expiresAt,
        dataAccessExpiresAt: data.data_access_expires_at,
        type: data.type,
        appId: data.app_id,
        scopes,
        hasRequiredMessagingScope,
        hasRequiredManagementScope,
        warning,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error inspecting token';
      return {
        isValid: false,
        isPermanent: false,
        expiresAt: 0,
        scopes: [],
        hasRequiredMessagingScope: false,
        hasRequiredManagementScope: false,
        error: msg,
      };
    }
  }

  /**
   * Sends an approved template reminder message.
   */
  async sendTemplate(
    options: {
      phoneNumberId: string;
      accessToken: string;
    },
    payload: WhatsAppTemplateSendPayload
  ): Promise<WhatsAppSendResult> {
    const { phoneNumberId, accessToken } = options;
    const { to, templateName, languageCode, bodyParameters } = payload;

    const cleanRecipient = to.replace(/[^0-9]/g, '');
    if (!cleanRecipient || cleanRecipient.length < 8) {
      return { success: false, error: 'Invalid recipient phone number format' };
    }

    const requestBody = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: cleanRecipient,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode || 'en_US' },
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
      const cleanPhoneId = phoneNumberId.trim();
      const url = `${GRAPH_BASE_URL}/${cleanPhoneId}/messages`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(15000), // 15s timeout
      });

      const json = await response.json();

      if (!response.ok) {
        const errorMsg = json.error?.message || `Meta message dispatch failed (${response.status})`;
        logger.error('Meta template send failed', {
          status: response.status,
          code: json.error?.code,
          template: templateName,
        });
        return {
          success: false,
          error: errorMsg,
          errorCode: json.error?.code,
        };
      }

      const messageId = json.messages?.[0]?.id;
      return { success: true, messageId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error sending template';
      logger.error('Meta template dispatch exception', { error: msg });
      return { success: false, error: msg };
    }
  }

  /**
   * Sends a free-form customer service text message (used for STOP/START auto-replies).
   */
  async sendTextMessage(
    options: {
      phoneNumberId: string;
      accessToken: string;
    },
    payload: {
      to: string;
      text: string;
    }
  ): Promise<WhatsAppSendResult> {
    const { phoneNumberId, accessToken } = options;
    const { to, text } = payload;

    const cleanRecipient = to.replace(/[^0-9]/g, '');
    if (!cleanRecipient || cleanRecipient.length < 8) {
      return { success: false, error: 'Invalid recipient phone number format' };
    }

    const requestBody = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: cleanRecipient,
      type: 'text',
      text: {
        preview_url: false,
        body: text.slice(0, 4096),
      },
    };

    try {
      const cleanPhoneId = phoneNumberId.trim();
      const url = `${GRAPH_BASE_URL}/${cleanPhoneId}/messages`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(10000),
      });

      const json = (await res.json().catch(() => ({}))) as {
        messages?: Array<{ id: string }>;
        error?: { message?: string; code?: number };
      };

      if (!res.ok) {
        const errorMsg = json.error?.message || 'Failed sending text message';
        logger.error('Meta Cloud API text send failed', {
          status: res.status,
          error: errorMsg,
        });
        return {
          success: false,
          error: errorMsg,
          errorCode: json.error?.code,
        };
      }

      const messageId = json.messages?.[0]?.id;
      return { success: true, messageId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error sending text';
      logger.error('Meta text dispatch exception', { error: msg });
      return { success: false, error: msg };
    }
  }

  /**
   * Fetches message templates registered on the creator's WABA.
   */
  async fetchTemplates(options: {
    wabaId: string;
    accessToken: string;
  }): Promise<{
    success: boolean;
    templates?: Array<{
      id: string;
      name: string;
      status: 'APPROVED' | 'PENDING' | 'REJECTED' | 'PAUSED';
      category: string;
      language: string;
    }>;
    error?: string;
  }> {
    const { wabaId, accessToken } = options;

    if (!wabaId || !/^\d{5,30}$/.test(wabaId.trim())) {
      return { success: false, error: 'Invalid WABA ID format' };
    }

    try {
      const cleanWabaId = wabaId.trim();
      const url = `${GRAPH_BASE_URL}/${cleanWabaId}/message_templates?fields=id,name,status,category,language&limit=100`;

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken.trim()}`,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      });

      const json = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: json.error?.message || `Failed to fetch templates from Meta (${response.status})`,
        };
      }

      const templates = (json.data || []).map((t: Record<string, string>) => ({
        id: t.id,
        name: t.name,
        status: t.status as 'APPROVED' | 'PENDING' | 'REJECTED' | 'PAUSED',
        category: t.category,
        language: t.language,
      }));

      return { success: true, templates };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Network error fetching templates',
      };
    }
  }

  /**
   * Creates a template directly on Meta WhatsApp Cloud API via POST /{wabaId}/message_templates.
   */
  async createTemplate(options: {
    wabaId: string;
    accessToken: string;
    template: WhatsAppTemplateDefinition;
  }): Promise<{
    success: boolean;
    templateId?: string;
    status?: string;
    error?: string;
  }> {
    const { wabaId, accessToken, template } = options;

    if (!wabaId || !/^\d{5,30}$/.test(wabaId.trim())) {
      return { success: false, error: 'Invalid WABA ID format' };
    }

    const examples = TEMPLATE_EXAMPLES[template.step] || [];

    const payload = {
      name: template.templateName,
      category: template.category,
      language: template.language,
      parameter_format: 'POSITIONAL',
      components: [
        {
          type: 'BODY',
          text: template.bodyText,
          example: {
            body_text: [examples],
          },
        },
      ],
    };

    try {
      const cleanWabaId = wabaId.trim();
      const url = `${GRAPH_BASE_URL}/${cleanWabaId}/message_templates`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      const json = await response.json();

      if (!response.ok) {
        const errorMsg = json.error?.message || `Template creation failed (${response.status})`;
        return {
          success: false,
          error: errorMsg,
        };
      }

      return {
        success: true,
        templateId: json.id,
        status: json.status || 'PENDING',
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Network error creating template',
      };
    }
  }
}
