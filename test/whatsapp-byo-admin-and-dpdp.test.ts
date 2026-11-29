import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// Hoisted mocks for admin guard, audit, alerts, and supabase
const {
  mockAssertFreshMfa,
  mockLogAuditEvent,
  mockSendAdminSecurityAlert,
  dbState,
  supabaseMock,
} = vi.hoisted(() => {
  const dbState = {
    connections: new Map<string, Record<string, unknown>>(),
    connectionSecrets: new Map<string, Record<string, unknown>>(),
    auditLogs: [] as Record<string, unknown>[],
    securityAlerts: [] as Record<string, unknown>[],
  };

  const mockAssertFreshMfa = vi.fn(async () => ({
    user: { id: 'admin-owner-uuid-12345', email: 'owner@paytrail.online' },
    isOwner: true,
  }));

  const mockLogAuditEvent = vi.fn(async (event: Record<string, unknown>) => {
    dbState.auditLogs.push(event);
  });

  const mockSendAdminSecurityAlert = vi.fn(async (alert: Record<string, unknown>) => {
    dbState.securityAlerts.push(alert);
  });

  const supabaseMock = {
    from: vi.fn((table: string) => {
      if (table === 'whatsapp_connections') {
        return {
          select: () => ({
            eq: (_col: string, val: string) => ({
              maybeSingle: async () => ({
                data: dbState.connections.get(val) || null,
                error: null,
              }),
            }),
          }),
          update: (payload: Record<string, unknown>) => ({
            eq: async (_col: string, val: string) => {
              const existing = dbState.connections.get(val);
              if (existing) {
                Object.assign(existing, payload);
              }
              return { error: null };
            },
          }),
        };
      }

      if (table === 'whatsapp_connection_secrets') {
        return {
          delete: () => ({
            eq: async (_col: string, val: string) => {
              dbState.connectionSecrets.delete(val);
              return { error: null };
            },
          }),
        };
      }

      return {
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
        }),
      };
    }),
  };

  return {
    mockAssertFreshMfa,
    mockLogAuditEvent,
    mockSendAdminSecurityAlert,
    dbState,
    supabaseMock,
  };
});

// Mock dependencies
vi.mock('@/lib/security/admin-guard', () => ({
  assertFreshMfaForSensitiveAction: mockAssertFreshMfa,
  getVerifiedAdminContext: mockAssertFreshMfa,
}));

vi.mock('@/lib/audit', () => ({
  logAuditEvent: mockLogAuditEvent,
}));

vi.mock('@/lib/security/admin-alerts', () => ({
  sendAdminSecurityAlert: mockSendAdminSecurityAlert,
}));

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => supabaseMock,
}));

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Map([['x-real-ip', '203.0.113.42']])),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

describe('Phase 6: Owner Admin Controls, Privacy & DPDP Documentation Verification', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ENCRYPTION_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    dbState.connections.clear();
    dbState.connectionSecrets.clear();
    dbState.auditLogs.length = 0;
    dbState.securityAlerts.length = 0;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('1. Owner Admin Revoke Action (revokeWhatsAppConnectionAction)', () => {
    it('validates input parameters and rejects invalid UUID or short reason', async () => {
      const { revokeWhatsAppConnectionAction } = await import(
        '@/app/(admin)/admin/actions-platform'
      );

      // Invalid UUID
      const res1 = await revokeWhatsAppConnectionAction('not-a-uuid', 'Valid reason string');
      expect(res1.error).toContain('Invalid connection ID');

      // Reason too short
      const validTestUuid = '11111111-1111-4111-8111-111111111111';
      const res2 = await revokeWhatsAppConnectionAction(
        validTestUuid,
        'no'
      );
      expect(res2.error).toContain('at least 3 characters');
    });

    it('enforces fresh MFA and owner admin verification before executing revocation', async () => {
      const { revokeWhatsAppConnectionAction } = await import(
        '@/app/(admin)/admin/actions-platform'
      );

      mockAssertFreshMfa.mockRejectedValueOnce(
        new Error('MFA step-up required for high-risk action')
      );

      const validTestUuid = '11111111-1111-4111-8111-111111111111';
      await expect(
        revokeWhatsAppConnectionAction(
          validTestUuid,
          'Abusive spam activity detected'
        )
      ).rejects.toThrow('MFA step-up required');
    });

    it('returns error when connection does not exist', async () => {
      const { revokeWhatsAppConnectionAction } = await import(
        '@/app/(admin)/admin/actions-platform'
      );

      const connId = '11111111-1111-4111-8111-111111111111';
      const res = await revokeWhatsAppConnectionAction(connId, 'Abusive spamming pattern');

      expect(res.error).toBe('Target WhatsApp connection not found.');
    });

    it('successfully revokes connection, purges stored secrets, logs audit, and sends alert', async () => {
      const { revokeWhatsAppConnectionAction } = await import(
        '@/app/(admin)/admin/actions-platform'
      );

      const connId = '22222222-2222-4222-8222-222222222222';
      const userId = 'user-owner-test-123';

      dbState.connections.set(connId, {
        id: connId,
        user_id: userId,
        status: 'connected',
        phone_number_id: '1029384756',
        display_phone_number: '+91 98765 43210',
      });

      dbState.connectionSecrets.set(connId, {
        connection_id: connId,
        encrypted_access_token: 'secret-token-ciphertext',
      });

      const res = await revokeWhatsAppConnectionAction(
        connId,
        'Compromised API token and brand spam reports'
      );

      expect(res.success).toBe(true);
      expect(res.error).toBeUndefined();

      // Check connection status updated to 'revoked'
      const updated = dbState.connections.get(connId);
      expect(updated?.status).toBe('revoked');
      expect(updated?.last_error).toContain('Revoked by administrator: Compromised API token');

      // Check secrets purged from secure storage
      expect(dbState.connectionSecrets.has(connId)).toBe(false);

      // Check immutable audit log recorded
      expect(dbState.auditLogs).toHaveLength(1);
      const audit = dbState.auditLogs[0];
      expect(audit.action).toBe('whatsapp_connection_revoked');
      expect(audit.entityType).toBe('whatsapp_connection');
      expect(audit.entityId).toBe(connId);

      // Check admin security alert dispatched
      expect(dbState.securityAlerts).toHaveLength(1);
      const alert = dbState.securityAlerts[0];
      expect(alert.type).toBe('ADMIN_SETTINGS_CHANGED');
      expect(alert.severity).toBe('MEDIUM');
    });
  });

  describe('2. Admin UI Component Safety & Theme Compliance', () => {
    it('verifies components/admin/whatsapp-monitor-view.tsx has zero purple or violet styles', () => {
      const filePath = path.join(
        process.cwd(),
        'components',
        'admin',
        'whatsapp-monitor-view.tsx'
      );
      const content = fs.readFileSync(filePath, 'utf-8');

      // Ensure no purple or violet color classes exist
      const purpleMatches = content.match(/\b(purple|violet)-[0-9]{2,3}\b/gi) || [];
      expect(purpleMatches).toHaveLength(0);
    });

    it('verifies admin page strictly selects public connection metadata without secrets', () => {
      const filePath = path.join(
        process.cwd(),
        'app',
        '(admin)',
        'admin',
        'whatsapp',
        'page.tsx'
      );
      const content = fs.readFileSync(filePath, 'utf-8');

      // Ensure secrets table is NOT queried in admin page
      expect(content).not.toContain('whatsapp_connection_secrets');
      expect(content).not.toContain('encrypted_access_token');
      expect(content).not.toContain('encrypted_app_secret');
      expect(content).toContain('whatsapp_connections');
    });
  });

  describe('3. DPDP Data Map Documentation Integrity', () => {
    it('verifies docs/dpdp/data_map.csv includes all BYO-WABA tables and correct encryption declarations', () => {
      const csvPath = path.join(process.cwd(), 'docs', 'dpdp', 'data_map.csv');
      expect(fs.existsSync(csvPath)).toBe(true);

      const content = fs.readFileSync(csvPath, 'utf-8');
      const lines = content.split('\n').map((l) => l.trim()).filter(Boolean);

      // Verify header format
      expect(lines[0]).toBe(
        'Location,Data Subject,Category,Purpose,Source,Assumed Legal Basis,Access Roles,Encryption / Masking,Retention Today,Data Minimisation Verdict'
      );

      // Verify BYO WhatsApp entries
      const connPhoneId = lines.find((l) => l.startsWith('whatsapp_connections.phone_number_id'));
      expect(connPhoneId).toBeDefined();

      const connDisplayPhone = lines.find((l) =>
        l.startsWith('whatsapp_connections.display_phone_number')
      );
      expect(connDisplayPhone).toBeDefined();
      expect(connDisplayPhone).toContain('Masked in Admin UI');

      const secToken = lines.find((l) =>
        l.startsWith('whatsapp_connection_secrets.encrypted_access_token')
      );
      expect(secToken).toBeDefined();
      expect(secToken).toContain('Encrypted (AES-256-GCM)');
      expect(secToken).toContain('Zero client access');

      const secAppSecret = lines.find((l) =>
        l.startsWith('whatsapp_connection_secrets.encrypted_app_secret')
      );
      expect(secAppSecret).toBeDefined();
      expect(secAppSecret).toContain('Encrypted (AES-256-GCM)');
      expect(secAppSecret).toContain('Zero client access');

      const logConnId = lines.find((l) =>
        l.startsWith('whatsapp_reminder_logs.connection_id')
      );
      expect(logConnId).toBeDefined();

      const logCostType = lines.find((l) =>
        l.startsWith('whatsapp_reminder_logs.cost_type')
      );
      expect(logCostType).toBeDefined();
      expect(logCostType).toContain('creator_direct');
    });

    it('verifies docs/dpdp/data_map.md documents Bring-Your-Own WABA and third-party processors in Flow 5', () => {
      const mdPath = path.join(process.cwd(), 'docs', 'dpdp', 'data_map.md');
      expect(fs.existsSync(mdPath)).toBe(true);

      const content = fs.readFileSync(mdPath, 'utf-8');
      expect(content).toContain('Flow 5: Payment Follow-ups & Bring-Your-Own WhatsApp Reminders');
      expect(content).toContain('whatsapp_connection_secrets');
      expect(content).toContain('cost_type: \'creator_direct\'');
      expect(content).toContain('Meta Platforms Inc');
      expect(content).toContain('Fail-Safe Email Fallback');
    });

    it('verifies Owner Manual Testing Guide exists and covers required operational steps', () => {
      const guidePath = path.join(process.cwd(), 'docs', 'whatsapp_byo', 'manual_testing_guide.md');
      expect(fs.existsSync(guidePath)).toBe(true);

      const content = fs.readFileSync(guidePath, 'utf-8');
      expect(content).toContain('Permanent System User Access Token');
      expect(content).toContain('Emergency Per-Connection Kill Switch');
      expect(content).toContain('STOP');
      expect(content).toContain('START');
      expect(content).toContain('/api/cron/whatsapp-health');
    });
  });
});
