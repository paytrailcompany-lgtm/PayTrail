import crypto from 'crypto';
import { safeDecryptPan, safeDecryptGstin, safeDecryptBankDetails } from '@/lib/security/encryption';
import type { Database } from '@/lib/types/database';

export interface FullUserDataExport {
  export_metadata: {
    export_version: string;
    generated_at: string;
    jurisdiction: string;
    disclaimer: string;
    data_fiduciary: string;
  };
  account: {
    id: string;
    email: string | null;
    created_at: string;
  };
  profile: unknown;
  deals: unknown[];
  milestones: unknown[];
  invoices: unknown[];
  payments: unknown[];
  contacts: unknown[];
  reminders: unknown[];
  reminder_rules: unknown[];
  consent_records: unknown[];
  policy_acceptances: unknown[];
  nomination: unknown;
  privacy_requests: unknown[];
}

const EXPORT_SIGNING_PEPPER =
  process.env.DPDP_IP_SALT?.trim() ||
  process.env.ADMIN_SECRET?.trim() ||
  'paytrail_dpdp_export_token_pepper_2026';

/**
 * Creates a signed, tamper-evident 15-minute download token for data exports.
 */
export function signExportDownloadToken(userId: string, format: 'json' | 'csv'): string {
  const expiresAt = Date.now() + 15 * 60 * 1000; // 15 minutes TTL
  const payload = `${userId}:${format}:${expiresAt}`;
  const signature = crypto
    .createHmac('sha256', EXPORT_SIGNING_PEPPER)
    .update(payload)
    .digest('hex');

  const tokenData = JSON.stringify({ payload, signature });
  return Buffer.from(tokenData).toString('base64url');
}

/**
 * Validates a download token and returns the authorized userId and format, or null if expired/tampered.
 */
export function verifyExportDownloadToken(
  tokenString: string
): { userId: string; format: 'json' | 'csv' } | null {
  try {
    const raw = Buffer.from(tokenString, 'base64url').toString('utf8');
    const { payload, signature } = JSON.parse(raw);

    const expectedSig = crypto
      .createHmac('sha256', EXPORT_SIGNING_PEPPER)
      .update(payload)
      .digest('hex');

    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
      return null;
    }

    const [userId, format, expStr] = payload.split(':');
    const expiresAt = Number.parseInt(expStr, 10);

    if (Date.now() > expiresAt) {
      return null; // Expired
    }

    if (format !== 'json' && format !== 'csv') {
      return null;
    }

    return { userId, format };
  } catch {
    return null;
  }
}

/**
 * Decrypts sensitive profile fields for authenticated creator export.
 */
export function decryptProfileForExport(profile: Database['public']['Tables']['profiles']['Row'] | null) {
  if (!profile) return null;
  return {
    ...profile,
    pan: profile.pan ? safeDecryptPan(profile.pan).value : '',
    gstin: profile.gstin ? safeDecryptGstin(profile.gstin).value : null,
    bank_details: profile.bank_details ? safeDecryptBankDetails(profile.bank_details).value : null,
  };
}

/**
 * Flattens structured data into CSV format for standard tabular data portability.
 */
export function convertExportToCsv(data: FullUserDataExport): string {
  const lines: string[] = [];

  // Header row
  lines.push('Category,Record_ID,Entity_Name_Or_Identifier,Key_Attributes,Date_Recorded');

  // Profile
  if (data.profile && typeof data.profile === 'object') {
    const p = data.profile as Record<string, unknown>;
    lines.push(
      `"Profile","${data.account.id}","${escapeCsv(String(p.full_name || ''))}","handle: ${escapeCsv(String(p.handle || ''))}; business: ${escapeCsv(String(p.business_name || ''))}","${data.account.created_at}"`
    );
  }

  // Deals
  for (const deal of data.deals) {
    const d = deal as Record<string, unknown>;
    lines.push(
      `"Deals","${d.id || ''}","${escapeCsv(String(d.campaign_name || 'Deal'))}","amount_paise: ${d.total_amount_paise || 0}; status: ${d.status || ''}","${d.created_at || ''}"`
    );
  }

  // Invoices
  for (const inv of data.invoices) {
    const i = inv as Record<string, unknown>;
    lines.push(
      `"Invoices","${i.id || ''}","${escapeCsv(String(i.invoice_number || 'Invoice'))}","total_paise: ${i.total_paise || 0}; status: ${i.status || ''}","${i.created_at || ''}"`
    );
  }

  // Contacts
  for (const contact of data.contacts) {
    const c = contact as Record<string, unknown>;
    lines.push(
      `"Contacts","${c.id || ''}","${escapeCsv(String(c.name || ''))}","email: ${escapeCsv(String(c.email || ''))}; role: ${c.role || ''}","${c.created_at || ''}"`
    );
  }

  // Consent Records
  for (const consent of data.consent_records) {
    const cr = consent as Record<string, unknown>;
    lines.push(
      `"Consent_Ledger","${cr.id || ''}","${escapeCsv(String(cr.purpose || ''))}","status: ${cr.status || ''}; channel: ${cr.channel || ''}; notice_version: ${cr.notice_version || ''}","${cr.timestamp || ''}"`
    );
  }

  // Privacy Requests
  for (const req of data.privacy_requests) {
    const pr = req as Record<string, unknown>;
    lines.push(
      `"Privacy_Requests","${pr.id || ''}","${escapeCsv(String(pr.request_type || ''))}","status: ${pr.status || ''}","${pr.created_at || ''}"`
    );
  }

  return lines.join('\n');
}

function escapeCsv(val: string): string {
  return val.replace(/"/g, '""');
}
