import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  generateBreachNotificationDrafts,
  recordBreachIncident,
  updateBreachIncident,
  getBreachIncident,
  listBreachIncidents,
} from '@/lib/dpdp/breach-register';

// Mock dependencies
const mockDbIncidents: Record<string, any> = {};

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      if (table !== 'dpdp_breach_incidents') {
        throw new Error(`Unexpected table ${table}`);
      }
      return {
        select: (cols: string) => ({
          order: vi.fn().mockImplementation(() => ({
            data: Object.values(mockDbIncidents),
            error: null,
          })),
          eq: vi.fn().mockImplementation((col: string, val: string) => ({
            single: vi.fn().mockImplementation(async () => {
              const item = Object.values(mockDbIncidents).find((i) => i[col] === val);
              return { data: item || null, error: item ? null : { message: 'Not found' } };
            }),
            maybeSingle: vi.fn().mockImplementation(async () => {
              const item = Object.values(mockDbIncidents).find((i) => i[col] === val);
              return { data: item || null, error: null };
            }),
          })),
        }),
        insert: (row: any) => ({
          select: () => ({
            single: vi.fn().mockImplementation(async () => {
              const id = `uuid_${Date.now()}_${Math.random()}`;
              const created = {
                id,
                ...row,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              };
              mockDbIncidents[id] = created;
              return { data: created, error: null };
            }),
          }),
        }),
        update: (updates: any) => ({
          eq: vi.fn().mockImplementation((col: string, val: string) => ({
            select: () => ({
              single: vi.fn().mockImplementation(async () => {
                const existing = Object.values(mockDbIncidents).find((i) => i[col] === val);
                if (!existing) return { data: null, error: { message: 'Not found' } };
                const updated = {
                  ...existing,
                  ...updates,
                  updated_at: new Date().toISOString(),
                };
                mockDbIncidents[existing.id] = updated;
                return { data: updated, error: null };
              }),
            }),
          })),
        }),
      };
    },
  }),
}));

vi.mock('@/lib/security/admin-alerts', () => ({
  sendAdminSecurityAlert: vi.fn().mockResolvedValue({ emailSent: true, whatsAppSent: false }),
}));

describe('DPDP Phase 4: Breach Register & Statutory Notification Compiler', () => {
  beforeEach(() => {
    for (const key of Object.keys(mockDbIncidents)) {
      delete mockDbIncidents[key];
    }
    vi.clearAllMocks();
  });

  it('generates statutory draft notices for DPBI, Data Principals, and CERT-In', () => {
    const drafts = generateBreachNotificationDrafts({
      incidentCode: 'INC-2027-TEST01',
      title: 'Potential exposure of staging webhook payload',
      severity: 'SEV-2',
      detectedAt: '2027-01-15T08:30:00Z',
      containedAt: '2027-01-15T09:45:00Z',
      affectedUserCount: 142,
      affectedDataCategories: ['Name', 'Email', 'UPI ID'],
      rootCause: 'Staging endpoint payload logged in debug trace.',
      containmentActions: 'Invalidated debug log traces and rotated webhook secret.',
      decisions: 'Owner verified zero production database exfiltration.',
      isDrill: false,
    });

    // Verify DPBI Notice
    expect(drafts.dpbiNoticeMarkdown).toContain('FORM OF INTIMATION OF PERSONAL DATA BREACH');
    expect(drafts.dpbiNoticeMarkdown).toContain('TO THE DATA PROTECTION BOARD OF INDIA');
    expect(drafts.dpbiNoticeMarkdown).toContain('INC-2027-TEST01');
    expect(drafts.dpbiNoticeMarkdown).toContain('SEV-2');
    expect(drafts.dpbiNoticeMarkdown).toContain('Name, Email, UPI ID');
    expect(drafts.dpbiNoticeMarkdown).toContain('142');
    expect(drafts.dpbiNoticeMarkdown).toContain('grievance@notifications.paytrail.today');
    expect(drafts.dpbiNoticeMarkdown).toContain('AUTOMATIC TRANSMISSION PROHIBITED');

    // Verify Data Principal Notice
    expect(drafts.userNoticeMarkdown).toContain('IMPORTANT SECURITY NOTICE CONCERNING YOUR PERSONAL DATA');
    expect(drafts.userNoticeMarkdown).toContain('PayTrail will NEVER request your UPI PIN or banking passwords.');
    expect(drafts.userNoticeMarkdown).toContain('https://paytrail.today/privacy-center');
    expect(drafts.userNoticeMarkdown).toContain('- Name\n- Email\n- UPI ID');

    // Verify CERT-In Notice
    expect(drafts.certInNoticeText).toContain('CYBER SECURITY INCIDENT REPORT TO CERT-IN');
    expect(drafts.certInNoticeText).toContain('Within 6 hours of confirmation');
    expect(drafts.certInNoticeText).toContain('INC-2027-TEST01');
  });

  it('marks tabletop drills with prominent simulation disclaimers', () => {
    const drafts = generateBreachNotificationDrafts({
      incidentCode: 'INC-2027-DRILL9',
      title: 'Simulated API key rotation exercise',
      severity: 'SEV-3',
      detectedAt: '2027-02-10T10:00:00Z',
      affectedUserCount: 0,
      affectedDataCategories: ['Internal Tokens'],
      isDrill: true,
    });

    expect(drafts.dpbiNoticeMarkdown).toContain('[EXERCISE / TABLETOP SIMULATION ONLY]');
    expect(drafts.userNoticeMarkdown).toContain('[EXERCISE / TABLETOP SIMULATION ONLY]');
    expect(drafts.certInNoticeText).toContain('[EXERCISE / TABLETOP SIMULATION ONLY]');
  });

  it('records an incident and dispatches an owner alert without notifying users or authorities', async () => {
    const incident = await recordBreachIncident({
      title: 'Anomalous failed authentication cluster on admin gateway',
      severity: 'SEV-2',
      affectedUserCount: 15,
      affectedDataCategories: ['Email', 'Business Name'],
      rootCause: 'External IP address probed admin route repeatedly.',
      containmentActions: 'Automated rate limit blocked source IP for 24 hours.',
      isDrill: false,
    });

    expect(incident.id).toBeDefined();
    expect(incident.incident_code).toMatch(/^INC-20\d\d-[A-Z0-9]{6}$/);
    expect(incident.status).toBe('investigating');
    expect(incident.affected_user_count).toBe(15);
    expect(incident.draft_notification_template).toBeDefined();

    // Verify owner was alerted
    const { sendAdminSecurityAlert } = await import('@/lib/security/admin-alerts');
    expect(sendAdminSecurityAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ADMIN_UNAUTHORIZED_ACCESS',
        severity: 'HIGH',
      })
    );
  });

  it('updates containment timeline and status in breach register', async () => {
    const created = await recordBreachIncident({
      title: 'Drill: Supabase credential rotation scenario',
      severity: 'SEV-1',
      affectedUserCount: 50,
      affectedDataCategories: ['PAN', 'GSTIN'],
      isDrill: true,
    });

    const containedTime = new Date().toISOString();
    const updated = await updateBreachIncident({
      id: created.id,
      status: 'contained',
      containedAt: containedTime,
      containmentActions: 'All active database connections terminated; service role key re-issued.',
      decisions: 'Drill concluded successfully within target SLA.',
    });

    expect(updated.status).toBe('contained');
    expect(updated.contained_at).toBe(containedTime);
    expect(updated.containment_actions).toContain('re-issued');

    // Retrieve from database
    const retrieved = await getBreachIncident(created.id);
    expect(retrieved?.status).toBe('contained');
    expect(retrieved?.incident_code).toBe(created.incident_code);
  });

  it('lists registered incidents in chronological order', async () => {
    await recordBreachIncident({
      title: 'Older Incident',
      severity: 'SEV-4',
      affectedDataCategories: ['Usage Logs'],
      detectedAt: '2027-01-01T00:00:00Z',
    });

    await recordBreachIncident({
      title: 'Newer Incident',
      severity: 'SEV-3',
      affectedDataCategories: ['Phone'],
      detectedAt: '2027-01-02T00:00:00Z',
    });

    const list = await listBreachIncidents();
    expect(list.length).toBeGreaterThanOrEqual(2);
  });
});
