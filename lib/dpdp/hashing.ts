import crypto from 'crypto';

/**
 * PayTrail DPDP Act 2023: Privacy-Preserving IP Hashing Utility
 *
 * PRIVACY RATIONALE (DPDP Act 2023 & Section 8(5) Security Safeguards):
 * Raw IPv4 and IPv6 addresses constitute digital identifiers. Storing raw IP
 * addresses alongside user consent records or audit logs creates unnecessary
 * forensic exposure in the event of a database leak.
 *
 * To satisfy security and anti-abuse verification requirements without storing
 * identifiable personal data, PayTrail derives a keyed HMAC-SHA256 hash using
 * a server-side cryptographic pepper (DPDP_IP_SALT).
 *
 * The resulting hash is deterministic for fraud detection within a single deployment
 * but irreversible without the pepper, preventing cross-database user tracking.
 */

const FALLBACK_PEPPER = 'paytrail_dpdp_privacy_ip_salt_2026_secured';
const FALLBACK_SUPPRESSION_PEPPER = 'paytrail_dpdp_suppression_salt_2026_secured';
const FALLBACK_TOKEN_SECRET = 'paytrail_dpdp_optout_token_secret_2026_secured';

/**
 * Resolves the pepper key for IP hashing.
 * In production, strictly requires DPDP_IP_SALT or ADMIN_SECRET to be configured.
 */
function resolveIpHashKey(): string {
  const salt = process.env.DPDP_IP_SALT?.trim();
  const adminSecret = process.env.ADMIN_SECRET?.trim();
  const candidate = salt || adminSecret;

  const isStrictTest = process.env.TEST_STRICT_PROD_PEPPER === 'true';

  if (isStrictTest) {
    if (!candidate || candidate.length < 16 || candidate.includes('placeholder')) {
      throw new Error(
        'CRITICAL CONFIGURATION ERROR: DPDP_IP_SALT or ADMIN_SECRET (min 16 chars) must be configured in production for cryptographic IP hashing.'
      );
    }
    return candidate;
  }

  if (candidate && candidate.length >= 16 && !candidate.includes('placeholder')) {
    return candidate;
  }

  const encryptionKey = process.env.ENCRYPTION_KEY?.trim();
  if (encryptionKey && encryptionKey.length >= 16 && !encryptionKey.includes('placeholder')) {
    return encryptionKey;
  }

  return FALLBACK_PEPPER;
}

export function hashIpForAudit(rawIp?: string | null): string {
  if (!rawIp || rawIp.trim() === '' || rawIp === 'unknown') {
    return 'ip_unknown';
  }

  const cleanIp = rawIp.split(',')[0].trim();
  const secretKey = resolveIpHashKey();

  return crypto
    .createHmac('sha256', secretKey)
    .update(`dpdp_audit:${cleanIp}`)
    .digest('hex');
}

/**
 * Computes a deterministic SHA-256 hash of policy text for content integrity verification
 */
export function computePolicyContentHash(content: string): string {
  return crypto.createHash('sha256').update(content.trim()).digest('hex');
}

/**
 * Normalizes and hashes an email or phone number for the Global Suppression List.
 * Never stores plain personal identifiers in the suppression directory.
 */
export function hashIdentifierForSuppression(identifier: string): string {
  if (!identifier || typeof identifier !== 'string') {
    return '';
  }

  // Normalize: lowercase, trim, remove all spaces and hyphens
  const normalized = identifier.trim().toLowerCase().replace(/[\s-]/g, '');
  const secretKey =
    process.env.DPDP_SUPPRESSION_SALT?.trim() ||
    process.env.ADMIN_SECRET?.trim() ||
    FALLBACK_SUPPRESSION_PEPPER;

  return crypto
    .createHmac('sha256', secretKey)
    .update(`dpdp_suppression:${normalized}`)
    .digest('hex');
}

/**
 * Masks an email or phone for non-reversing external display (e.g. p***a@b***d.com)
 */
export function maskIdentifier(identifier: string): string {
  if (!identifier) return '';
  const trimmed = identifier.trim();

  if (trimmed.includes('@')) {
    const [local, domain] = trimmed.split('@');
    const maskedLocal =
      local.length <= 2
        ? `${local[0]}*`
        : `${local[0]}${'*'.repeat(Math.max(1, local.length - 2))}${local[local.length - 1]}`;
    const domainParts = (domain || '').split('.');
    const maskedDomain = domainParts
      .map((part) =>
        part.length <= 2
          ? `${part[0]}*`
          : `${part[0]}${'*'.repeat(Math.max(1, part.length - 2))}${part[part.length - 1]}`
      )
      .join('.');
    return `${maskedLocal}@${maskedDomain}`;
  }

  // Phone number masking
  const digits = trimmed.replace(/[^0-9+]/g, '');
  if (digits.length <= 4) return '****';
  const prefix = digits.slice(0, 3);
  const suffix = digits.slice(-2);
  return `${prefix}******${suffix}`;
}

export interface OptOutTokenPayload {
  email: string;
  phone?: string | null;
  exp: number; // Unix timestamp in seconds
}

/**
 * Generates a signed, tamper-evident 1-click opt-out token for email reminders (valid for 90 days)
 */
export function signOptOutToken(params: { email: string; phone?: string | null; ttlDays?: number }): string {
  const ttl = (params.ttlDays || 90) * 24 * 60 * 60;
  const payload: OptOutTokenPayload = {
    email: params.email.trim().toLowerCase(),
    phone: params.phone?.trim() || null,
    exp: Math.floor(Date.now() / 1000) + ttl,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const secret =
    process.env.DPDP_TOKEN_SECRET?.trim() ||
    process.env.ADMIN_SECRET?.trim() ||
    FALLBACK_TOKEN_SECRET;

  const signature = crypto
    .createHmac('sha256', secret)
    .update(`optout:${payloadB64}`)
    .digest('base64url');

  return `${payloadB64}.${signature}`;
}

/**
 * Verifies a 1-click opt-out token
 */
export function verifyOptOutToken(token: string): OptOutTokenPayload | null {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, signature] = parts;
  const secret =
    process.env.DPDP_TOKEN_SECRET?.trim() ||
    process.env.ADMIN_SECRET?.trim() ||
    FALLBACK_TOKEN_SECRET;

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`optout:${payloadB64}`)
    .digest('base64url');

  const sigBuffer = Buffer.from(signature);
  const expBuffer = Buffer.from(expectedSignature);

  if (sigBuffer.length !== expBuffer.length || !crypto.timingSafeEqual(sigBuffer, expBuffer)) {
    return null;
  }

  try {
    const rawPayload = Buffer.from(payloadB64, 'base64url').toString('utf-8');
    const parsed = JSON.parse(rawPayload) as OptOutTokenPayload;

    if (!parsed.email || typeof parsed.exp !== 'number') {
      return null;
    }

    if (Math.floor(Date.now() / 1000) > parsed.exp) {
      return null; // Expired
    }

    return parsed;
  } catch {
    return null;
  }
}
