/**
 * PayTrail DPDP Act 2023 & Rules 2025: Types & Constants
 * Target Status: Designed to Support DPDP Act, 2023 Compliance
 */

export type PolicyType = 'privacy_notice' | 'terms';

export type NoticeLocale =
  | 'en' // English (Default)
  | 'hi' // Hindi (Eighth Schedule)
  | 'hinglish' // Hinglish (Colloquial blend)
  | 'bn' // Bengali
  | 'te' // Telugu
  | 'mr' // Marathi
  | 'ta' // Tamil
  | 'gu' // Gujarati
  | 'kn' // Kannada
  | 'ml' // Malayalam
  | 'pa'; // Punjabi (extensible to all 22 Eighth Schedule languages)

export const SUPPORTED_NOTICE_LOCALES: { code: NoticeLocale; label: string; nativeLabel: string; requiresReview?: boolean }[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिंदी', requiresReview: true },
  { code: 'hinglish', label: 'Hinglish', nativeLabel: 'Hinglish (Conversational)', requiresReview: true },
];

export type ConsentPurpose =
  | 'core_service' // Required: Account, invoices, deal tracking, tax calculations
  | 'marketing_emails' // Optional: Product news, tips, feature announcements
  | 'whatsapp_notifications' // Optional: WhatsApp milestone reminders, voice deals
  | 'analytics' // Optional: Performance and usage diagnostics
  | 'ai_feature_processing'; // Optional: Viral Content Studio & voice transcription

export type ConsentStatus = 'granted' | 'withdrawn';

export type ConsentChannel =
  | 'web'
  | 'mobile_web'
  | 'api'
  | 'privacy_center'
  | 'signup'
  | 'onboarding';

export interface ConsentPurposeMetadata {
  purpose: ConsentPurpose;
  title: string;
  description: string;
  isRequired: boolean;
  defaultState: boolean;
  legalBasis: 'contractual_necessity' | 'consent' | 'legal_obligation';
}

export const CONSENT_PURPOSES: Record<ConsentPurpose, ConsentPurposeMetadata> = {
  core_service: {
    purpose: 'core_service',
    title: 'Essential Platform Operations',
    description:
      'Required to create your creator profile, process deals, calculate GST/TDS, generate invoices, and issue receipts.',
    isRequired: true,
    defaultState: true,
    legalBasis: 'contractual_necessity',
  },
  marketing_emails: {
    purpose: 'marketing_emails',
    title: 'Product Updates & Creator Growth',
    description:
      'Occasional emails about new features, tax deadlines, and creator monetization insights. Never shared with third parties.',
    isRequired: false,
    defaultState: false,
    legalBasis: 'consent',
  },
  whatsapp_notifications: {
    purpose: 'whatsapp_notifications',
    title: 'WhatsApp Alerts & Reminders',
    description:
      'Automated WhatsApp milestone alerts and voice-note deal creation via Meta WhatsApp Business Cloud API.',
    isRequired: false,
    defaultState: false,
    legalBasis: 'consent',
  },
  analytics: {
    purpose: 'analytics',
    title: 'Functional Analytics & Performance',
    description:
      'Aggregated performance telemetry to optimize page load speeds and API uptime. Zero third-party ad tracking.',
    isRequired: false,
    defaultState: false,
    legalBasis: 'consent',
  },
  ai_feature_processing: {
    purpose: 'ai_feature_processing',
    title: 'Viral Content Studio & Voice AI',
    description:
      'Processing creative prompts and voice notes through Google Gemini API. Audio buffers are immediately discarded.',
    isRequired: false,
    defaultState: false,
    legalBasis: 'consent',
  },
};

export interface PlainNoticeSummary {
  version: string;
  effectiveDate: string;
  dataCategories: { category: string; description: string }[];
  purposes: { purpose: string; description: string }[];
  thirdParties: { name: string; role: string; country: string }[];
  retention: string;
  rights: string[];
  grievanceContact: {
    name: string;
    email: string;
    sla: string;
  };
}

export interface ConsentRecordItem {
  id: string;
  purpose: ConsentPurpose;
  status: ConsentStatus;
  noticeVersion: string;
  timestamp: string;
  channel: ConsentChannel;
}
