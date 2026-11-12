import 'server-only';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { createServiceClient } from '@/lib/supabase/service';
import { siteConfig } from '@/lib/site-config';

// 29-character unambiguous uppercase charset (no 0, O, 1, I, L, 8, B)
const SAFE_CODE_CHARSET = '2345679ACDEFGHJKMNPQRSTUVWXYZ';

/**
 * Normalizes phone number into clean standard E.164 format (+919876543210)
 * Automatically handles spaces, dashes, leading zeroes, and defaults 10-digit
 * Indian mobile numbers starting with 6-9 to +91.
 */
export function normalizeE164Phone(raw: string): string {
  if (!raw) return '';
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';

  // Domestic Indian format with trunk prefix (09876543210 -> 9876543210)
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    digits = digits.slice(1);
  }

  // 10-digit Indian mobile number without country code
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    digits = `91${digits}`;
  }

  return `+${digits}`;
}

/**
 * Computes a keyed HMAC-SHA256 hash of the normalized phone number.
 * Used for database indexes, lookups, and one-account-per-number uniqueness
 * without exposing raw phone numbers in indexes, query logs, or plain text.
 */
export function computePhoneNumberHash(phone: string): string {
  const normalized = normalizeE164Phone(phone);
  const key = process.env.ENCRYPTION_KEY?.trim();
  if (!key) {
    throw new Error('CRITICAL: ENCRYPTION_KEY is required for phone number HMAC hashing.');
  }
  return crypto.createHmac('sha256', key).update(normalized).digest('hex');
}

/**
 * Generates a cryptographically secure random verification code.
 * Standard: 6 characters from an unambiguous charset (no look-alike characters).
 */
export function generateVerificationCode(length: number = 6): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += SAFE_CODE_CHARSET[bytes[i] % SAFE_CODE_CHARSET.length];
  }
  return code;
}

/**
 * Computes SHA-256 hash of a verification code for safe database storage.
 * Case-insensitive comparison.
 */
export function hashVerificationCode(code: string): string {
  return crypto
    .createHash('sha256')
    .update(code.trim().toUpperCase())
    .digest('hex');
}

/**
 * Masks a phone number for user interface display.
 * e.g. +919876543210 -> "+91 98••• ••210"
 */
export function maskPhoneNumber(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8) return phone;

  // Handle standard India 12-digit format (91 + 10 digits)
  if (digits.length === 12 && digits.startsWith('91')) {
    const prefix = digits.slice(2, 4);
    const suffix = digits.slice(-3);
    return `+91 ${prefix}••• ••${suffix}`;
  }

  // Generic international fallback: show first 2 and last 3 digits
  const countryCode = digits.slice(0, Math.min(2, digits.length - 5));
  const middleStart = digits.slice(countryCode.length, countryCode.length + 2);
  const suffix = digits.slice(-3);
  return `+${countryCode} ${middleStart}••• ••${suffix}`;
}

/**
 * Returns the PayTrail WhatsApp business bot phone number.
 * Prefers NEXT_PUBLIC_WHATSAPP_BOT_NUMBER if explicitly set,
 * otherwise falls back to siteConfig.whatsappNumber (or default test number).
 */
export function getWhatsAppBotNumber(): string {
  const customBot = process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER?.trim();
  if (customBot) {
    return customBot.replace(/\D/g, '');
  }
  const generalWa = siteConfig.whatsappNumber?.trim();
  if (generalWa) {
    return generalWa.replace(/\D/g, '');
  }
  // Local development / fallback test number
  return '919876543210';
}

/**
 * Builds the official click-to-chat WhatsApp deep link:
 * https://wa.me/<PAYTRAIL_WHATSAPP_NUMBER>?text=VERIFY%20<code>
 */
export function buildVerificationWhatsAppUrl(code: string): string {
  const botNumber = getWhatsAppBotNumber();
  const cleanCode = code.trim().toUpperCase();
  const message = `VERIFY ${cleanCode}`;
  return `https://wa.me/${botNumber}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates an SVG or PNG data URL for scanning the WhatsApp verification link.
 */
export async function generateVerificationQrDataUrl(waUrl: string): Promise<string> {
  try {
    return await QRCode.toDataURL(waUrl, {
      margin: 1,
      width: 200,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    });
  } catch {
    return '';
  }
}

/**
 * Scheduled cleanup: Expires pending verification attempts past their expires_at,
 * and deletes old expired or failed verification attempts older than 7 days.
 */
export async function cleanupExpiredWhatsAppVerifications(): Promise<{
  expiredCount: number;
  deletedCount: number;
}> {
  const supabase = createServiceClient();
  const nowIso = new Date().toISOString();
  const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  // 1. Mark expired for any pending records past expires_at
  const { data: expiredRecords } = await supabase
    .from('whatsapp_verifications')
    .update({ status: 'expired' })
    .eq('status', 'pending')
    .lt('expires_at', nowIso)
    .select('id');

  // 2. Delete ancient records (older than 7 days) to prevent database bloat
  const { data: deletedRecords } = await supabase
    .from('whatsapp_verifications')
    .delete()
    .in('status', ['expired', 'failed'])
    .lt('created_at', sevenDaysAgoIso)
    .select('id');

  return {
    expiredCount: expiredRecords?.length || 0,
    deletedCount: deletedRecords?.length || 0,
  };
}
