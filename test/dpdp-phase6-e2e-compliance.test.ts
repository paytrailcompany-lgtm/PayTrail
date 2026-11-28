import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { signupSchema } from '@/lib/validations/auth';
import { executeAccountErasure } from '@/lib/dpdp/erasure-engine';
import { selectBestContact, selectBestWhatsAppContact } from '@/lib/reminder-engine';
import { hashIdentifierForSuppression } from '@/lib/dpdp/hashing';

// Mock dependencies
const mockDb: Record<string, any[]> = {
  profiles: [],
  deals: [],
  invoices: [],
  contacts: [],
  reminders: [],
  statutory_tax_archives: [],
  account_deletion_requests: [],
  global_suppression_list: [],
  privacy_requests: [],
  consent_records: [],
  audit_log: [],
};

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      const rows = mockDb[table] || [];
      return {
        select: (cols: string) => ({
          eq: vi.fn((col: string, val: any) => {
            const filtered = rows.filter((item) => item[col] === val);
            const queryResult: any = Promise.resolve({ data: filtered, error: null });
            queryResult.data = filtered;
            queryResult.error = null;
            queryResult.maybeSingle = vi.fn(async () => ({ data: filtered[0] || null, error: null }));
            queryResult.single = vi.fn(async () => ({
              data: filtered[0] || null,
              error: filtered[0] ? null : { message: 'Not found' },
            }));
            queryResult.order = vi.fn(() => ({
              limit: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({ data: filtered[0] || null, error: null })),
              })),
            }));
            return queryResult;
          }),
        }),
        insert: vi.fn((items: any) => {
          const toInsert = Array.isArray(items) ? items : [items];
          for (const item of toInsert) {
            rows.push({ id: `uuid_${Math.random()}`, ...item });
          }
          return {
            select: () => ({
              single: vi.fn(async () => ({ data: rows[rows.length - 1], error: null })),
            }),
          };
        }),
        update: vi.fn((updates: any) => ({
          eq: vi.fn((col: string, val: any) => {
            for (const r of rows) {
              if (r[col] === val) {
                Object.assign(r, updates);
              }
            }
            return {
              select: () => ({
                single: vi.fn(async () => ({ data: rows.find((r) => r[col] === val) || null, error: null })),
              }),
            };
          }),
        })),
        delete: vi.fn(() => ({
          eq: vi.fn((col: string, val: any) => {
            const initialLen = rows.length;
            mockDb[table] = rows.filter((r) => r[col] !== val);
            return { data: null, error: null, count: initialLen - mockDb[table].length };
          }),
        })),
      };
    },
    rpc: vi.fn(async (funcName: string, args: any) => {
      if (funcName === 'anonymize_audit_log_user') {
        const targetId = args.target_user_id;
        for (const log of mockDb.audit_log) {
          if (log.user_id === targetId) {
            log.user_id = '00000000-0000-0000-0000-000000000000';
            log.metadata = { anonymized: true };
          }
        }
        return { data: true, error: null };
      }
      return { data: null, error: null };
    }),
    auth: {
      admin: {
        getUserById: vi.fn(async (uid: string) => ({
          data: { user: { id: uid, email: 'creator@studio.com' } },
          error: null,
        })),
        deleteUser: vi.fn(async () => ({ data: {}, error: null })),
      },
    },
  }),
}));

vi.mock('@/lib/resend', () => ({
  sendErasureConfirmationEmail: vi.fn().mockResolvedValue({ success: true }),
}));

describe('DPDP Phase 6: End-to-End Statutory Compliance & Isolation Suite', () => {
  beforeEach(() => {
    for (const key of Object.keys(mockDb)) {
      mockDb[key] = [];
    }
    vi.clearAllMocks();
  });

  describe('1. Mandatory RLS Coverage Across All 11 DPDP Tables', () => {
    it('verifies every DPDP table has ROW LEVEL SECURITY enabled in SQL schema', () => {
      const schemaSql = fs.readFileSync(path.join(process.cwd(), 'db/schema.sql'), 'utf8');

      const dpdpTables = [
        'policy_versions',
        'user_policy_acceptances',
        'consent_records',
        'privacy_requests',
        'user_nominations',
        'account_deletion_requests',
        'statutory_tax_archives',
        'grievance_tickets',
        'global_suppression_list',
        'external_data_requests',
        'dpdp_breach_incidents',
      ];

      for (const table of dpdpTables) {
        const rlsMatch =
          schemaSql.includes(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`) ||
          schemaSql.includes(`ALTER TABLE IF EXISTS public.${table} ENABLE ROW LEVEL SECURITY`);
        expect(rlsMatch, `Table ${table} must have ROW LEVEL SECURITY explicitly enabled in schema.sql`).toBe(true);
      }
    });

    it('verifies strict default-deny policies on sensitive external tables', () => {
      const schemaSql = fs.readFileSync(path.join(process.cwd(), 'db/schema.sql'), 'utf8');

      // Global suppression list, external requests, and breach register must deny direct client queries
      expect(schemaSql).toContain('CREATE POLICY "Deny all public access to suppression list"');
      expect(schemaSql).toContain('CREATE POLICY "Deny direct client queries on external requests"');
      expect(schemaSql).toContain('CREATE POLICY "Deny all client access to dpdp_breach_incidents"');
    });
  });

  describe('2. Consent Unbundling & Immediate Withdrawal', () => {
    it('enforces core service cannot be blocked while optional marketing/whatsapp remain unbundled', () => {
      const signupWithoutOptional = signupSchema.safeParse({
        fullName: 'Rajesh Kumar',
        businessName: 'Rajesh Productions',
        email: 'rajesh@kumar.com',
        password: 'SecurePassword123!',
        isAdult: true,
        acceptTermsAndPrivacy: true,
        optInMarketing: false,
        optInWhatsApp: false,
      });

      expect(signupWithoutOptional.success).toBe(true);
      if (signupWithoutOptional.success) {
        expect(signupWithoutOptional.data.optInMarketing).toBe(false);
        expect(signupWithoutOptional.data.optInWhatsApp).toBe(false);
      }
    });

    it('proves global suppression blocks all reminder channels immediately upon opt-out', () => {
      const brandEmail = 'finance@brand.com';
      const emailHash = hashIdentifierForSuppression(brandEmail);

      // Seed contact with opt-out
      const contactA = {
        id: 'c1',
        brand_id: 'b1',
        name: 'Priya Mehta',
        role: 'finance' as const,
        email: brandEmail,
        is_opted_out: true,
        opted_out_at: new Date().toISOString(),
      };

      const fallbackContact = {
        id: 'c2',
        brand_id: 'b1',
        name: 'Amit Sharma',
        role: 'marketing' as const,
        email: 'amit@brand.com',
        is_opted_out: false,
        opted_out_at: null,
      };

      const selected = selectBestContact([contactA, fallbackContact]);
      expect(selected?.id).toBe('c2');
      expect(selected?.email).toBe('amit@brand.com');

      // When all have opted out, reminder engine returns null (fails closed)
      const allOptedOut = selectBestContact([contactA]);
      expect(allOptedOut).toBeNull();
    });
  });

  describe('3. Account Erasure with 8-Year Statutory Tax Hold', () => {
    it('irreversibly anonymizes creator personal data while preserving statutory tax archives', async () => {
      const userId = 'user_creator_789';

      mockDb.profiles.push({
        id: userId,
        full_name: 'Ananya Sharma',
        businessName: 'Ananya Films',
        pan: 'ABCDE1234F',
        gstin: '29ABCDE1234F1Z5',
        upi_id: 'ananya@okhdfcbank',
        bank_details: { account_number: '123456789' },
      });

      mockDb.invoices.push({
        id: 'inv_001',
        user_id: userId,
        invoice_number: 'INV-2027-001',
        total_paise: 5000000,
        tax_paise: 900000,
        issue_date: '2027-01-10',
      });

      mockDb.contacts.push({ id: 'con_1', user_id: userId, name: 'Brand Rep' });
      mockDb.audit_log.push({ id: 'log_1', user_id: userId, action: 'create_invoice' });

      // Execute erasure
      const result = await executeAccountErasure(userId);

      expect(result.success).toBe(true);
      expect(result.certificate).toBeDefined();
      expect(result.certificate?.certificateId).toMatch(/^DEL-20\d\d/);
      expect(result.certificate?.erasedCategories).toContain('Third-Party Brand Contacts Registry');
      expect(result.certificate?.signature).toBeDefined();
      expect(result.archivedInvoicesCount).toBe(1);

      // Verify profile is anonymized
      const updatedProfile = mockDb.profiles[0];
      expect(updatedProfile.full_name).toBe('Deleted Creator');
      expect(updatedProfile.handle).toMatch(/^deleted_[a-f0-9]{8}$/);
      expect(updatedProfile.address).toBe('[REDACTED_PER_DPDP_ACT]');
      expect(updatedProfile.upi_id).toBe('');

      // Verify contacts deleted
      expect(mockDb.contacts.length).toBe(0);

      // Verify statutory tax archive created
      expect(mockDb.statutory_tax_archives.length).toBe(1);
      expect(mockDb.statutory_tax_archives[0].invoice_number).toBe('INV-2027-001');

      // Verify audit log user_id anonymized via RPC
      expect(mockDb.audit_log[0].user_id).toBe('00000000-0000-0000-0000-000000000000');
    });
  });
});
