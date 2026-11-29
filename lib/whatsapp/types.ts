/**
 * PayTrail: Bring-Your-Own WhatsApp Cloud API (BYO-WABA) Type Definitions
 *
 * Guarantees zero secret exposure over API boundaries and strict type safety
 * across server actions, webhooks, and provider implementations.
 */

import type {
  WhatsAppByoConnectionStatus,
  WhatsAppQualityRating,
} from '@/lib/types/database';

export type { WhatsAppByoConnectionStatus, WhatsAppQualityRating };

export const GRAPH_API_VERSION = 'v22.0';
export const GRAPH_BASE_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

export const WHATSAPP_CONSENT_NOTICE_VERSION = '2026.1';

/**
 * Public metadata view of a user's WhatsApp connection.
 * Safe to send to the client browser. Never contains access tokens or app secrets.
 */
export interface WhatsAppConnectionPublicView {
  id: string;
  userId: string;
  status: WhatsAppByoConnectionStatus;
  phoneNumberId: string;
  wabaId: string;
  appId: string | null;
  displayPhoneNumber: string;
  verifiedName: string | null;
  qualityRating: WhatsAppQualityRating;
  tokenLast4: string;
  appSecretLast4: string | null;
  webhookCallbackUrl: string;
  webhookVerifyToken?: string | null;
  lastVerifiedAt: string;
  lastWebhookAt: string | null;
  lastError: string | null;
  consentAcknowledgedAt: string | null;
  consentNoticeVersion: string | null;
  createdAt: string;
}

/**
 * Encrypted connection secrets stored in whatsapp_connection_secrets.
 * Accessible ONLY by the server service-role client.
 */
export interface WhatsAppConnectionSecretRecord {
  connectionId: string;
  encryptedAccessToken: string;
  tokenKeyVersion: string;
  tokenLast4: string;
  encryptedAppSecret: string | null;
  appSecretKeyVersion: string | null;
  appSecretLast4: string | null;
  webhookVerifyToken: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Token introspection details returned by Meta's debug_token endpoint.
 */
export interface TokenInspectionResult {
  isValid: boolean;
  isPermanent: boolean;
  expiresAt: number; // Unix timestamp; 0 = never expires (System User token)
  dataAccessExpiresAt?: number;
  type?: string; // 'SYSTEM_USER' | 'USER' | 'APP'
  appId?: string;
  scopes: string[];
  hasRequiredMessagingScope: boolean;
  hasRequiredManagementScope: boolean;
  warning?: string;
  error?: string;
}

/**
 * Payload parameters for sending approved WhatsApp templates.
 */
export interface WhatsAppTemplateSendPayload {
  to: string;
  templateName: string;
  languageCode: string;
  bodyParameters: string[];
}

/**
 * Result of sending a WhatsApp template message.
 */
export interface WhatsAppSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  errorCode?: number;
}

/**
 * Recommended reminder templates managed by PayTrail.
 */
export type ReminderTemplateStep =
  | 'upcoming_due'
  | 'due_today'
  | 'overdue_first'
  | 'overdue_second'
  | 'payment_received';

export interface WhatsAppTemplateDefinition {
  step: ReminderTemplateStep;
  templateName: string;
  category: 'UTILITY';
  language: string;
  description: string;
  bodyText: string;
  variableSlots: string[];
}

/**
 * Provider interface abstracting WhatsApp operations.
 * Enables switching from Direct BYO to Embedded Signup or BSPs seamlessly.
 */
export interface IWhatsAppProvider {
  readonly providerId: string;

  verifyCredentials(credentials: {
    phoneNumberId: string;
    accessToken: string;
    wabaId?: string;
  }): Promise<{
    success: boolean;
    displayPhoneNumber?: string;
    verifiedName?: string | null;
    qualityRating?: WhatsAppQualityRating;
    error?: string;
  }>;

  inspectToken(credentials: {
    accessToken: string;
    appId: string;
    appSecret: string;
  }): Promise<TokenInspectionResult>;

  sendTemplate(
    options: {
      phoneNumberId: string;
      accessToken: string;
    },
    payload: WhatsAppTemplateSendPayload
  ): Promise<WhatsAppSendResult>;

  fetchTemplates(options: {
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
  }>;

  createTemplate(options: {
    wabaId: string;
    accessToken: string;
    template: WhatsAppTemplateDefinition;
  }): Promise<{
    success: boolean;
    templateId?: string;
    status?: string;
    error?: string;
  }>;

  sendTextMessage?(
    options: {
      phoneNumberId: string;
      accessToken: string;
    },
    payload: {
      to: string;
      text: string;
    }
  ): Promise<WhatsAppSendResult>;
}
