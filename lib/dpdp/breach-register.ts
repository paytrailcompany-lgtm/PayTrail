import 'server-only';

import crypto from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { logger } from '@/lib/logger';
import { sendAdminSecurityAlert } from '@/lib/security/admin-alerts';
import type { Database } from '@/lib/types/database';

export type BreachSeverity = 'SEV-1' | 'SEV-2' | 'SEV-3' | 'SEV-4';
export type BreachStatus = 'investigating' | 'contained' | 'resolved' | 'closed';

export type BreachIncidentRow = Database['public']['Tables']['dpdp_breach_incidents']['Row'];

export interface RecordBreachIncidentParams {
  title: string;
  severity: BreachSeverity;
  detectedAt?: string;
  affectedUserCount?: number;
  affectedDataCategories: string[];
  rootCause?: string;
  containmentActions?: string;
  decisions?: string;
  isDrill?: boolean;
}

export interface UpdateBreachIncidentParams {
  id: string;
  status?: BreachStatus;
  containedAt?: string | null;
  affectedUserCount?: number;
  affectedDataCategories?: string[];
  rootCause?: string;
  containmentActions?: string;
  decisions?: string;
  dpbiNotifiedAt?: string | null;
  usersNotifiedAt?: string | null;
}

export interface BreachNotificationDrafts {
  dpbiNoticeMarkdown: string;
  userNoticeMarkdown: string;
  certInNoticeText: string;
}

/**
 * Compiles statutory notification templates for owner review.
 * NOTE: The application NEVER automatically transmits notices to regulatory bodies or users.
 * All draft notifications require explicit review, sign-off, and manual dispatch by the Data Fiduciary owner.
 */
export function generateBreachNotificationDrafts(incident: {
  incidentCode: string;
  title: string;
  severity: BreachSeverity;
  detectedAt: string;
  containedAt?: string | null;
  affectedUserCount: number;
  affectedDataCategories: string[];
  rootCause?: string | null;
  containmentActions?: string | null;
  decisions?: string | null;
  isDrill?: boolean;
}): BreachNotificationDrafts {
  const isDrillPrefix = incident.isDrill ? '[EXERCISE / TABLETOP SIMULATION ONLY] ' : '';
  const nowIso = new Date().toISOString();

  // 1. Notice to the Data Protection Board of India (DPBI) per DPDP Act 2023 Sec 8(6) & DPDP Rules 2025
  const dpbiNoticeMarkdown = `---
${isDrillPrefix}FORM OF INTIMATION OF PERSONAL DATA BREACH
TO THE DATA PROTECTION BOARD OF INDIA
(Under Section 8(6) of the Digital Personal Data Protection Act, 2023 & DPDP Rules, 2025)
STATUS: DRAFT FOR DATA FIDUCIARY OWNER REVIEW ONLY - AUTOMATIC TRANSMISSION PROHIBITED
---

1. DATA FIDUCIARY DETAILS:
- Legal Entity: PayTrail Technologies Private Limited (Placeholder - Requires Legal Review)
- Registration / CIN: UNVERIFIED (Pending Incorporation / CA Confirmation)
- Registered Office: Bangalore, Karnataka, India
- Grievance Officer / DPO: K. K. Mah (Owner) <grievance@notifications.paytrail.today>

2. INCIDENT IDENTIFIER & TIMELINE:
- Incident Code: ${incident.incidentCode}
- Incident Title: ${isDrillPrefix}${incident.title}
- Severity Classification: ${incident.severity}
- Time of Identification / Detection: ${incident.detectedAt}
- Time of Containment: ${incident.containedAt || 'In progress / under active containment'}
- Intimation Draft Generated: ${nowIso}

3. NATURE AND SCOPE OF PERSONAL DATA BREACH:
- Description: ${incident.rootCause || 'Root cause investigation currently ongoing by security engineering.'}
- Categories of Personal Data Impacted: ${incident.affectedDataCategories.join(', ') || 'Under evaluation'}
- Estimated Number of Affected Data Principals: ${incident.affectedUserCount.toLocaleString('en-IN')}

4. TECHNICAL & ORGANIZATIONAL SAFEGUARDS ADOPTED:
- Immediate Containment Measures: ${incident.containmentActions || 'Active session revocation, credential rotation, and perimeter rate-limit hardening initiated.'}
- Remedial & Preventive Safeguards: ${incident.decisions || 'Forensic log export, DB snapshots preserved for CERT-In / DPBI verification.'}

5. REMEDIAL GUIDANCE FOR DATA PRINCIPALS:
- Recommended advice provided to affected users regarding mitigation (e.g. credential updates, UPI/bank verification).

6. DECLARATION:
- Verified by Data Fiduciary Authorized Signatory: [PENDING OWNER SIGN-OFF]
- Date of Submission: [UNSUBMITTED - DRAFT]
`;

  // 2. Plain-language Notice to Affected Data Principals (Users & Brand Contacts)
  const userNoticeMarkdown = `---
${isDrillPrefix}IMPORTANT SECURITY NOTICE CONCERNING YOUR PERSONAL DATA
PAYTRAIL DATA PROTECTION TEAM
STATUS: DRAFT FOR OWNER REVIEW ONLY - DO NOT DISPATCH WITHOUT AUTHORIZATION
---

Dear Creator / Partner,

We are writing to inform you about a security incident that may have involved some of your personal data on PayTrail. Protecting your information and maintaining transparency is our statutory duty under India's Digital Personal Data Protection Act, 2023.

WHAT HAPPENED?
On ${incident.detectedAt}, our security monitoring identified ${isDrillPrefix.toLowerCase()}${incident.title}. ${incident.containedAt ? `Our team contained the incident on ${incident.containedAt}.` : 'Our security team is actively containing the issue.'}

WHAT DATA WAS INVOLVED?
According to our forensic review, the following categories of information were potentially exposed or accessed:
${incident.affectedDataCategories.map((c) => `- ${c}`).join('\n')}

WHAT ACTIONS WE HAVE TAKEN:
${incident.containmentActions || 'We immediately revoked compromised credentials, enhanced firewall filtering, and isolated affected runtime components.'}

WHAT YOU SHOULD DO:
1. Review your recent invoices, payment reminders, and bank receipts for any unusual activity.
2. If you notice any suspicious communication purporting to be from PayTrail, verify the sender domain. PayTrail will NEVER request your UPI PIN or banking passwords.
3. You can review and manage your privacy rights at any time in your logged-in Privacy Center (https://paytrail.today/privacy-center).

WHO TO CONTACT:
If you have questions or require assistance, our designated Grievance Officer is available directly:
- Name: PayTrail Grievance Redressal Officer
- Email: grievance@notifications.paytrail.today
- Address: Bangalore, Karnataka, India
`;

  // 3. CERT-In Cybersecurity Incident Reporting Template (Directions under Sec 70B IT Act, 2000)
  const certInNoticeText = `
${isDrillPrefix}CYBER SECURITY INCIDENT REPORT TO CERT-IN (INCIDENT REPORTING FORMAT)
Reporting Timeline: Within 6 hours of confirmation (CERT-In Directions April 2022)
Incident Tracking Code: ${incident.incidentCode}

1. Name of Reporting Organization: PayTrail Technologies Private Limited (Pending Legal Confirmation)
2. Contact Person / Role: Owner / Lead Security Engineer <owner@paytrail.today>
3. Nature / Type of Incident: ${incident.severity} - ${incident.title}
4. Date and Time of Incident Detection: ${incident.detectedAt}
5. Impacted Assets / URLs: https://paytrail.today / Supabase Infrastructure
6. Brief Description: ${incident.rootCause || 'Under investigation.'}
7. Containment Measures Executed: ${incident.containmentActions || 'Credentials rotated, sessions invalidated.'}
8. Number of Affected Systems / Users: ${incident.affectedUserCount}
9. Log Data / Forensic Preservation: Preserved in read-only audit archive.
`.trim();

  return {
    dpbiNoticeMarkdown,
    userNoticeMarkdown,
    certInNoticeText,
  };
}

/**
 * Registers a new personal data breach incident in the audit ledger.
 */
export async function recordBreachIncident(params: RecordBreachIncidentParams): Promise<BreachIncidentRow> {
  const supabase = createServiceClient();
  const year = new Date().getFullYear();
  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const incidentCode = `INC-${year}-${randomSuffix}`;
  const detectedAt = params.detectedAt || new Date().toISOString();

  const drafts = generateBreachNotificationDrafts({
    incidentCode,
    title: params.title,
    severity: params.severity,
    detectedAt,
    affectedUserCount: params.affectedUserCount || 0,
    affectedDataCategories: params.affectedDataCategories,
    rootCause: params.rootCause,
    containmentActions: params.containmentActions,
    decisions: params.decisions,
    isDrill: params.isDrill,
  });

  const fullDraftTemplate = JSON.stringify(drafts);

  const { data, error } = await supabase
    .from('dpdp_breach_incidents')
    .insert({
      incident_code: incidentCode,
      title: params.title,
      severity: params.severity,
      status: 'investigating',
      detected_at: detectedAt,
      affected_user_count: params.affectedUserCount || 0,
      affected_data_categories: params.affectedDataCategories,
      root_cause: params.rootCause || null,
      containment_actions: params.containmentActions || null,
      decisions: params.decisions || null,
      draft_notification_template: fullDraftTemplate,
      is_drill: params.isDrill || false,
    })
    .select('*')
    .single();

  if (error || !data) {
    logger.error('Failed to record breach incident in database', { error, incidentCode });
    throw new Error(`Failed to record breach incident: ${error?.message || 'Unknown database error'}`);
  }

  // Dispatch owner alert (unless it is explicitly an automated unit test without owner alerting)
  try {
    await sendAdminSecurityAlert({
      type: 'ADMIN_UNAUTHORIZED_ACCESS',
      severity: params.severity === 'SEV-1' ? 'CRITICAL' : 'HIGH',
      title: `[DPDP BREACH REGISTER] ${params.severity}: ${params.title}`,
      reason: `Incident ${incidentCode} registered in breach ledger. Status: investigating.`,
      details: {
        incidentCode,
        severity: params.severity,
        affectedUsers: params.affectedUserCount || 0,
        isDrill: params.isDrill || false,
      },
    });
  } catch (alertErr) {
    logger.warn('Failed to dispatch breach registration owner alert', { alertErr });
  }

  return data;
}

/**
 * Updates an ongoing incident and re-compiles regulatory notification drafts.
 */
export async function updateBreachIncident(params: UpdateBreachIncidentParams): Promise<BreachIncidentRow> {
  const supabase = createServiceClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('dpdp_breach_incidents')
    .select('*')
    .eq('id', params.id)
    .single();

  if (fetchErr || !existing) {
    throw new Error(`Breach incident ${params.id} not found.`);
  }

  const updatedCategories = params.affectedDataCategories ?? existing.affected_data_categories;
  const updatedUserCount = params.affectedUserCount ?? existing.affected_user_count;
  const updatedRootCause = params.rootCause ?? existing.root_cause;
  const updatedContainment = params.containmentActions ?? existing.containment_actions;
  const updatedDecisions = params.decisions ?? existing.decisions;
  const updatedContainedAt = params.containedAt !== undefined ? params.containedAt : existing.contained_at;

  const drafts = generateBreachNotificationDrafts({
    incidentCode: existing.incident_code,
    title: existing.title,
    severity: existing.severity,
    detectedAt: existing.detected_at,
    containedAt: updatedContainedAt,
    affectedUserCount: updatedUserCount,
    affectedDataCategories: updatedCategories,
    rootCause: updatedRootCause,
    containmentActions: updatedContainment,
    decisions: updatedDecisions,
    isDrill: existing.is_drill,
  });

  const { data: updated, error: updateErr } = await supabase
    .from('dpdp_breach_incidents')
    .update({
      status: params.status ?? existing.status,
      contained_at: updatedContainedAt,
      affected_user_count: updatedUserCount,
      affected_data_categories: updatedCategories,
      root_cause: updatedRootCause,
      containment_actions: updatedContainment,
      decisions: updatedDecisions,
      dpbi_notified_at: params.dpbiNotifiedAt !== undefined ? params.dpbiNotifiedAt : existing.dpbi_notified_at,
      users_notified_at: params.usersNotifiedAt !== undefined ? params.usersNotifiedAt : existing.users_notified_at,
      draft_notification_template: JSON.stringify(drafts),
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.id)
    .select('*')
    .single();

  if (updateErr || !updated) {
    throw new Error(`Failed to update breach incident: ${updateErr?.message || 'Unknown error'}`);
  }

  return updated;
}

/**
 * Lists all breach incidents for owner admin review.
 */
export async function listBreachIncidents(): Promise<BreachIncidentRow[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('dpdp_breach_incidents')
    .select('*')
    .order('detected_at', { ascending: false });

  if (error) {
    logger.error('Failed to list breach incidents', { error });
    return [];
  }

  return data || [];
}

/**
 * Fetches a single breach incident by code or ID.
 */
export async function getBreachIncident(idOrCode: string): Promise<BreachIncidentRow | null> {
  const supabase = createServiceClient();
  const isIncidentCode = idOrCode.startsWith('INC-');

  const query = supabase.from('dpdp_breach_incidents').select('*');
  const { data, error } = isIncidentCode
    ? await query.eq('incident_code', idOrCode).maybeSingle()
    : await query.eq('id', idOrCode).maybeSingle();

  if (error) {
    logger.error('Failed to fetch breach incident', { idOrCode, error });
    return null;
  }

  return data;
}
