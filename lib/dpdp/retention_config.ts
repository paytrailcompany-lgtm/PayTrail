/**
 * PayTrail DPDP Act 2023 & DPDP Rules 2025: Data Retention Schedule & Policy Config
 *
 * STATUTORY COMPLIANCE NOTICE:
 * Under Section 8(7) of India's Digital Personal Data Protection Act, 2023:
 * A Data Fiduciary must cease to retain personal data as soon as it is reasonable
 * to assume that the specified purpose is no longer being served, UNLESS retention
 * is necessary for compliance with any law for the time being in force.
 *
 * CONFLICT RESOLUTION (Tax Law vs DPDP Right to Erasure):
 * - Income Tax Act, 1961 (Sec 44AA/44AB): Mandates retention of accounting books
 *   and tax invoices for 6 years from the end of the relevant assessment year (~8 years).
 * - Central Goods and Services Tax (CGST) Act, 2017 (Sec 36): Mandates retention
 *   for 72 months (6 years) from the due date of furnishing the annual return (~7.5 years).
 *
 * NOTE: Where statutory retention periods are subject to legal ambiguity, they are
 * marked with `isConfirmedByCounsel: false` and registered in /docs/dpdp/lawyer_questions.md.
 */

export interface RetentionPolicyItem {
  id: string;
  name: string;
  category: string;
  retentionUnit: 'days' | 'years';
  retentionValue: number;
  statutoryRationale: string;
  legalReference: string;
  isConfirmedByCounsel: boolean;
  actionOnExpiry: 'hard_delete' | 'anonymize' | 'selective_archive';
}

export const DPDP_RETENTION_SCHEDULE: Record<string, RetentionPolicyItem> = {
  // 1. Account Deletion Grace Period
  ACCOUNT_DELETION_GRACE_PERIOD: {
    id: 'ACCOUNT_DELETION_GRACE_PERIOD',
    name: 'Account Deletion Grace Window',
    category: 'User Account Management',
    retentionUnit: 'days',
    retentionValue: 14,
    statutoryRationale:
      'Provides a cancellable 14-day window for accidental deletion recovery before irreversible cryptographic erasure and anonymization.',
    legalReference: 'DPDP Act 2023 Section 12(3) & Platform Terms of Service',
    isConfirmedByCounsel: false,
    actionOnExpiry: 'anonymize',
  },

  // 2. Statutory GST Tax Invoices & Financial Archives
  STATUTORY_TAX_INVOICES: {
    id: 'STATUTORY_TAX_INVOICES',
    name: 'GST Tax Invoices & Accounting Records',
    category: 'Statutory Financial Records',
    retentionUnit: 'years',
    retentionValue: 8,
    statutoryRationale:
      'Mandatory retention of GST tax invoices, creator legal name, PAN, GSTIN, and gross payout values to comply with Indian revenue statutes.',
    legalReference:
      'Income Tax Act 1961 Sec 44AA / CGST Act 2017 Sec 36 / DPDP Act 2023 Sec 8(7)',
    isConfirmedByCounsel: false,
    actionOnExpiry: 'hard_delete',
  },

  // 3. Unlinked Brand Contacts
  UNLINKED_BRAND_CONTACTS: {
    id: 'UNLINKED_BRAND_CONTACTS',
    name: 'Unlinked Brand Contacts Registry',
    category: 'Third-Party Business Data',
    retentionUnit: 'days',
    retentionValue: 365,
    statutoryRationale:
      'Third-party business contacts not linked to any active deal or invoice within 365 days are purged to uphold the Data Minimisation principle.',
    legalReference: 'DPDP Act 2023 Section 4 & Section 8(7)',
    isConfirmedByCounsel: false,
    actionOnExpiry: 'hard_delete',
  },

  // 4. WhatsApp Deal Extraction Sessions
  WHATSAPP_DEAL_SESSIONS: {
    id: 'WHATSAPP_DEAL_SESSIONS',
    name: 'WhatsApp Voice-Note Transcripts & Sessions',
    category: 'Conversational Telemetry',
    retentionUnit: 'days',
    retentionValue: 7,
    statutoryRationale:
      'Raw conversational transcripts and pending deal sessions older than 7 days are purged from storage once confirmed or abandoned.',
    legalReference: 'DPDP Act 2023 Section 6(1) & Purpose Limitation',
    isConfirmedByCounsel: false,
    actionOnExpiry: 'hard_delete',
  },

  // 5. External Data Subject Requests (Non-Users)
  EXTERNAL_DATA_REQUESTS: {
    id: 'EXTERNAL_DATA_REQUESTS',
    name: 'External Privacy & Opt-Out Requests',
    category: 'Statutory Compliance Audit',
    retentionUnit: 'days',
    retentionValue: 365,
    statutoryRationale:
      'Records of non-user opt-outs and erasure requests retained for 1 year to provide demonstrable evidence of compliance to the Data Protection Board.',
    legalReference: 'DPDP Act 2023 Section 8(5) & Section 13',
    isConfirmedByCounsel: false,
    actionOnExpiry: 'anonymize',
  },

  // 6. Contact Form Submissions & Support Tickets
  CONTACT_INQUIRIES: {
    id: 'CONTACT_INQUIRIES',
    name: 'Public Contact Form & Support Inquiries',
    category: 'Support Inquiries',
    retentionUnit: 'days',
    retentionValue: 180,
    statutoryRationale:
      'General customer inquiries and support tickets are retained for 180 days post-resolution, then permanently deleted.',
    legalReference: 'DPDP Act 2023 Section 8(7) Storage Limitation',
    isConfirmedByCounsel: false,
    actionOnExpiry: 'hard_delete',
  },

  // 7. Security Audit & Access Logs
  SECURITY_AUDIT_LOGS: {
    id: 'SECURITY_AUDIT_LOGS',
    name: 'Security Audit Logs & Admin Access Records',
    category: 'Cybersecurity Telemetry',
    retentionUnit: 'years',
    retentionValue: 3,
    statutoryRationale:
      'System security and administrative audit records are retained for 3 years with anonymized user identifiers to satisfy cybersecurity directives.',
    legalReference: 'CERT-In Direction No. 20(3)/2022-CERT-In & DPDP Sec 8(5)',
    isConfirmedByCounsel: false,
    actionOnExpiry: 'anonymize',
  },

  // 8. Admin Perimeter Blocked Attempts
  ADMIN_BLOCKED_ATTEMPTS: {
    id: 'ADMIN_BLOCKED_ATTEMPTS',
    name: 'Admin Area Blocked Attempts & Scanner Hashes',
    category: 'Perimeter Defense Telemetry',
    retentionUnit: 'days',
    retentionValue: 90,
    statutoryRationale:
      'Stealth probe detection records and scanner IP hashes are retained for a rolling 90-day window for anomaly detection, then purged to minimize breach blast-radius.',
    legalReference: 'DPDP Act 2023 Section 8(7) Storage Limitation',
    isConfirmedByCounsel: false,
    actionOnExpiry: 'hard_delete',
  },
};

/**
 * Calculates the exact cutoff timestamp before which records should be erased or archived
 */
export function calculateRetentionCutoff(policyKey: keyof typeof DPDP_RETENTION_SCHEDULE): Date {
  const item = DPDP_RETENTION_SCHEDULE[policyKey];
  if (!item) {
    throw new Error(`Unknown retention policy key: ${String(policyKey)}`);
  }

  const cutoff = new Date();
  if (item.retentionUnit === 'days') {
    cutoff.setUTCDate(cutoff.getUTCDate() - item.retentionValue);
  } else if (item.retentionUnit === 'years') {
    cutoff.setUTCFullYear(cutoff.getUTCFullYear() - item.retentionValue);
  }

  return cutoff;
}
