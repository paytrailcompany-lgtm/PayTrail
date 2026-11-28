import crypto from 'crypto';

export interface DeletionCertificate {
  certificateId: string;
  anonymizedUserHash: string;
  requestedAt: string;
  completedAt: string;
  statutoryStandard: string;
  erasedCategories: string[];
  retainedStatutoryCategories: string[];
  signature: string;
  verificationIssuer: string;
}

const FALLBACK_SECRET = 'paytrail_dpdp_deletion_certificate_secret_2026';

function getCertificateSecret(): string {
  return (
    process.env.DPDP_TOKEN_SECRET?.trim() ||
    process.env.ADMIN_SECRET?.trim() ||
    FALLBACK_SECRET
  );
}

/**
 * Computes a cryptographic signature over the core erasure payload
 */
function computeCertificateSignature(params: {
  certificateId: string;
  anonymizedUserHash: string;
  completedAt: string;
  erasedCategories: string[];
}): string {
  const secret = getCertificateSecret();
  const canonicalString = [
    params.certificateId,
    params.anonymizedUserHash,
    params.completedAt,
    params.erasedCategories.slice().sort().join(','),
  ].join('|');

  return crypto.createHmac('sha256', secret).update(canonicalString).digest('hex');
}

/**
 * Generates a tamper-evident, cryptographically signed Deletion Certificate
 */
export function generateDeletionCertificate(params: {
  userId: string;
  requestedAt: string;
  completedAt?: string;
  hasArchivedInvoices?: boolean;
}): DeletionCertificate {
  const completedAt = params.completedAt || new Date().toISOString();
  const dateStr = completedAt.slice(0, 10).replace(/-/g, '');
  const randSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const certificateId = `DEL-${dateStr}-${randSuffix}`;

  const secret = getCertificateSecret();
  const anonymizedUserHash = crypto
    .createHmac('sha256', secret)
    .update(`dpdp_user_erasure:${params.userId}`)
    .digest('hex');

  const erasedCategories = [
    'User Profile & Login Credentials',
    'Bank Account Coordinates & UPI IDs',
    'Third-Party Brand Contacts Registry',
    'Active Commercial Deals & Deliverable Notes',
    'WhatsApp Deal Voice-Note Transcripts & Sessions',
    'Unsent Payment Reminders & Scheduled Queues',
    'Audit Trail Identity Coordinates (Anonymized)',
  ];

  const retainedStatutoryCategories = params.hasArchivedInvoices
    ? [
        'GST-Compliant Tax Invoices & Numbers (Selective Legal Hold under Income Tax Act Sec 44AA & CGST Act Sec 36)',
      ]
    : [];

  const signature = computeCertificateSignature({
    certificateId,
    anonymizedUserHash,
    completedAt,
    erasedCategories,
  });

  return {
    certificateId,
    anonymizedUserHash,
    requestedAt: params.requestedAt,
    completedAt,
    statutoryStandard:
      'Digital Personal Data Protection Act, 2023 (Section 12(3) Right to Erasure & Section 8(7) Retention Exceptions)',
    erasedCategories,
    retainedStatutoryCategories,
    signature,
    verificationIssuer: 'PayTrail Data Protection Officer (privacy@notifications.paytrail.online)',
  };
}

/**
 * Validates the cryptographic integrity of a Deletion Certificate
 */
export function verifyDeletionCertificate(certificate: DeletionCertificate): boolean {
  if (!certificate || !certificate.certificateId || !certificate.signature) {
    return false;
  }

  const expectedSignature = computeCertificateSignature({
    certificateId: certificate.certificateId,
    anonymizedUserHash: certificate.anonymizedUserHash,
    completedAt: certificate.completedAt,
    erasedCategories: certificate.erasedCategories,
  });

  const sigBuffer = Buffer.from(certificate.signature);
  const expBuffer = Buffer.from(expectedSignature);

  if (sigBuffer.length !== expBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(sigBuffer, expBuffer);
}

/**
 * Formats a deletion certificate into clean, human-readable text
 */
export function formatDeletionCertificateText(cert: DeletionCertificate): string {
  return `
================================================================================
                    PAYTRAIL STATUTORY DELETION CERTIFICATE
================================================================================
Certificate ID:        ${cert.certificateId}
Issued Under:          ${cert.statutoryStandard}
Anonymized Subject ID: ${cert.anonymizedUserHash}
Request Timestamp:     ${cert.requestedAt}
Completion Timestamp:  ${cert.completedAt}
Issuer:                ${cert.verificationIssuer}
--------------------------------------------------------------------------------
ERASED PERSONAL DATA CATEGORIES:
${cert.erasedCategories.map((c) => `  [ERASED]  ${c}`).join('\n')}

RETAINED STATUTORY CATEGORIES (Section 8(7) Legal Compliance):
${
  cert.retainedStatutoryCategories.length > 0
    ? cert.retainedStatutoryCategories.map((c) => `  [HOLD]    ${c}`).join('\n')
    : '  [NONE]    No statutory financial records were retained.'
}
--------------------------------------------------------------------------------
CRYPTOGRAPHIC INTEGRITY SIGNATURE (HMAC-SHA256):
${cert.signature}
================================================================================
  `.trim();
}
