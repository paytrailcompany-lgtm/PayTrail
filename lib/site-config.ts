import { z } from 'zod';

/**
 * PayTrail Central Public Site & Contact Configuration
 *
 * Single source of truth for public business identity, support channels,
 * social links, operating hours, and statutory compliance details.
 *
 * SAFETY INVARIANT:
 * This file is bundled into both client and server components.
 * It MUST NEVER import, expose, or reference server secrets, admin tokens,
 * or owner alert emails (such as OWNER_NOTIFY_EMAIL).
 */

const rawSiteConfigSchema = z.object({
  productName: z.string().min(1).default('PayTrail'),
  businessName: z.string().min(1).default('PayTrail India'),
  supportEmail: z.string().email().or(z.literal('')).default(''),
  supportPhone: z.string().default(''),
  supportPhoneE164: z.string().default(''),
  whatsappNumber: z.string().default(''),
  supportHours: z.string().default('Mon to Sat, 10:00 AM – 7:00 PM IST'),
  responseTimeNote: z.string().default('We reply within 1 to 2 business days'),
  instagramUrl: z.string().url().or(z.literal('')).default(''),
  youtubeUrl: z.string().url().or(z.literal('')).default(''),
  xUrl: z.string().url().or(z.literal('')).default(''),
  linkedinUrl: z.string().url().or(z.literal('')).default(''),
  facebookUrl: z.string().url().or(z.literal('')).default(''),
  redditUrl: z.string().url().or(z.literal('')).default(''),
  businessAddress: z.string().default(''),
  gstin: z.string().default(''),
  grievanceOfficerName: z.string().default(''),
  grievanceEmail: z.string().email().or(z.literal('')).default(''),
});

export type RawSiteConfig = z.infer<typeof rawSiteConfigSchema>;

/**
 * Normalizes phone string into clean E.164 digits for wa.me / tel links
 * Automatically handles formatting, spaces, + signs, and adds India +91 country
 * code if a 10-digit mobile number starting with 6-9 is provided.
 */
export function normalizePhoneDigits(phone?: string | null): string {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (!digits) return '';

  // Strip leading 0 often entered for domestic Indian numbers (e.g. 09876543210 -> 9876543210)
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    digits = digits.slice(1);
  }

  // If a 10-digit Indian mobile number was entered without country code, prefix with 91
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }

  return digits;
}

/**
 * Derives an @handle from an Instagram profile URL
 * e.g. https://instagram.com/paytrailcompany/ -> @paytrailcompany
 */
export function deriveInstagramHandle(url?: string | null): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const pathSegments = parsed.pathname.split('/').filter(Boolean);
    if (pathSegments.length > 0) {
      const handle = pathSegments[0].replace(/^@/, '');
      return handle ? `@${handle}` : '';
    }
  } catch {
    // If not a valid URL, fallback
    const match = url.match(/instagram\.com\/([a-zA-Z0-9._]+)/i);
    if (match?.[1]) {
      return `@${match[1]}`;
    }
  }
  return '';
}

/**
 * Normalizes web URLs by ensuring an https:// protocol prefix.
 * e.g. www.linkedin.com/in/... -> https://www.linkedin.com/in/...
 */
export function normalizeWebUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * Builds an official WhatsApp Click-to-Chat URL
 * Format: https://wa.me/<number>?text=<encoded_message>
 */
export function getWhatsAppChatUrl(
  phoneOrWaNumber?: string | null,
  customMessage?: string
): string | null {
  const cleanNumber = normalizePhoneDigits(phoneOrWaNumber);
  if (!cleanNumber || cleanNumber.length < 10) {
    return null;
  }

  const message =
    customMessage ||
    'Hello PayTrail Support, I have a question about my creator account.';

  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}

// Read from Next.js environment variables (prefixed with NEXT_PUBLIC_ for client access)
const rawValues = {
  productName:
    process.env.NEXT_PUBLIC_PRODUCT_NAME?.trim() || 'PayTrail',
  businessName:
    process.env.NEXT_PUBLIC_BUSINESS_NAME?.trim() || 'PayTrail India',
  supportEmail:
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || 'paytrailcompany@gmail.com',
  supportPhone:
    process.env.NEXT_PUBLIC_SUPPORT_PHONE?.trim() || '',
  supportPhoneE164:
    process.env.NEXT_PUBLIC_SUPPORT_PHONE_E164?.trim() || '',
  whatsappNumber:
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() || '',
  supportHours:
    process.env.NEXT_PUBLIC_SUPPORT_HOURS?.trim() ||
    'Mon to Sat, 10:00 AM – 7:00 PM IST',
  responseTimeNote:
    process.env.NEXT_PUBLIC_RESPONSE_TIME_NOTE?.trim() ||
    'We reply within 1 to 2 business days',
  instagramUrl:
    normalizeWebUrl(process.env.NEXT_PUBLIC_INSTAGRAM_URL),
  youtubeUrl:
    normalizeWebUrl(process.env.NEXT_PUBLIC_YOUTUBE_URL),
  xUrl:
    normalizeWebUrl(process.env.NEXT_PUBLIC_X_URL || process.env.NEXT_PUBLIC_TWITTER_URL),
  linkedinUrl:
    normalizeWebUrl(process.env.NEXT_PUBLIC_LINKEDIN_URL),
  facebookUrl:
    normalizeWebUrl(process.env.NEXT_PUBLIC_FACEBOOK_URL),
  redditUrl:
    normalizeWebUrl(process.env.NEXT_PUBLIC_REDDIT_URL),
  businessAddress:
    process.env.NEXT_PUBLIC_BUSINESS_ADDRESS?.trim() || '',
  gstin:
    process.env.NEXT_PUBLIC_GSTIN?.trim() || '',
  grievanceOfficerName:
    process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME?.trim() || '',
  grievanceEmail:
    process.env.NEXT_PUBLIC_GRIEVANCE_EMAIL?.trim() || '',
};

// Validate at module load time with Zod
const parsed = rawSiteConfigSchema.parse(rawValues);

// Derived fields and helpers
const derivedInstagramHandle = deriveInstagramHandle(parsed.instagramUrl);
const cleanWaNumber = normalizePhoneDigits(parsed.whatsappNumber);
const cleanPhoneE164 = parsed.supportPhoneE164 || normalizePhoneDigits(parsed.supportPhone);

export const siteConfig = {
  ...parsed,
  instagramHandle: derivedInstagramHandle,
  hasSupportEmail: Boolean(parsed.supportEmail),
  hasSupportPhone: Boolean(parsed.supportPhone),
  hasWhatsApp: Boolean(cleanWaNumber && cleanWaNumber.length >= 10),
  hasInstagram: Boolean(parsed.instagramUrl),
  hasYouTube: Boolean(parsed.youtubeUrl),
  hasX: Boolean(parsed.xUrl),
  hasLinkedIn: Boolean(parsed.linkedinUrl),
  hasFacebook: Boolean(parsed.facebookUrl),
  hasReddit: Boolean(parsed.redditUrl),
  hasSocials: Boolean(
    parsed.instagramUrl ||
      parsed.youtubeUrl ||
      parsed.xUrl ||
      parsed.linkedinUrl ||
      parsed.facebookUrl ||
      parsed.redditUrl
  ),
  hasAddress: Boolean(parsed.businessAddress),
  hasGstin: Boolean(parsed.gstin),
  hasGrievanceOfficer: Boolean(parsed.grievanceOfficerName || parsed.grievanceEmail),
  // Default WhatsApp Click-to-Chat URL
  defaultWhatsAppUrl: getWhatsAppChatUrl(parsed.whatsappNumber),
} as const;

export type SiteConfig = typeof siteConfig;
