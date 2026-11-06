import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { sanitizeAuditMetadata } from '@/lib/audit';

describe('Owner Identity Singleton & DB Security Verification', () => {
  const migrationPath = path.resolve(process.cwd(), 'db/migrations/20261106_phase1_owner_identity.sql');
  const migrationSql = fs.readFileSync(migrationPath, 'utf8');

  describe('1. Relational Singleton Architecture', () => {
    it('defines is_singleton boolean primary key constrained strictly to TRUE', () => {
      // Must contain primary key and CHECK (is_singleton = TRUE)
      expect(migrationSql).toMatch(/is_singleton\s+BOOLEAN\s+PRIMARY\s+KEY\s+DEFAULT\s+TRUE\s+CHECK\s*\(\s*is_singleton\s*=\s*TRUE\s*\)/i);
    });

    it('rejects a second row in a relational state machine simulation', () => {
      class MockOwnerIdentityTable {
        private rows: Array<{ is_singleton: boolean | null; owner_user_id: string }> = [];

        public insert(row: { is_singleton?: boolean | null; owner_user_id: string }) {
          const is_singleton = row.is_singleton !== undefined ? row.is_singleton : true;

          // 1. Check Constraint: CHECK (is_singleton = TRUE)
          if (is_singleton !== true) {
            throw new Error('CheckViolation: new row for relation "owner_identity" violates check constraint "owner_identity_is_singleton_check"');
          }

          // 2. Primary Key Unique Constraint: owner_identity_pkey
          const existing = this.rows.find((r) => r.is_singleton === is_singleton);
          if (existing) {
            throw new Error('UniqueViolation: duplicate key value violates unique constraint "owner_identity_pkey"');
          }

          this.rows.push({ is_singleton, owner_user_id: row.owner_user_id });
          return { success: true };
        }

        public count(): number {
          return this.rows.length;
        }
      }

      const table = new MockOwnerIdentityTable();

      // Row 1: First insert succeeds
      expect(() =>
        table.insert({ is_singleton: true, owner_user_id: '00000000-0000-0000-0000-000000000001' })
      ).not.toThrow();
      expect(table.count()).toBe(1);

      // Row 2: Second insert with true is REJECTED (Duplicate Primary Key)
      expect(() =>
        table.insert({ is_singleton: true, owner_user_id: '99999999-9999-9999-9999-999999999999' })
      ).toThrow(/UniqueViolation.*owner_identity_pkey/);
      expect(table.count()).toBe(1);

      // Row 2 (alternate attempt): Inserting false is REJECTED (Check Constraint Violation)
      expect(() =>
        table.insert({ is_singleton: false, owner_user_id: '99999999-9999-9999-9999-999999999999' })
      ).toThrow(/CheckViolation.*owner_identity_is_singleton_check/);
      expect(table.count()).toBe(1);

      // Row 2 (null attempt): Inserting null is REJECTED (Check Constraint Violation)
      expect(() =>
        table.insert({ is_singleton: null, owner_user_id: '99999999-9999-9999-9999-999999999999' })
      ).toThrow(/CheckViolation.*owner_identity_is_singleton_check/);
      expect(table.count()).toBe(1);
    });
  });

  describe('2. Direct Privilege Revocation', () => {
    it('revokes ALL privileges from anon, authenticated, service_role, and PUBLIC', () => {
      expect(migrationSql).toMatch(
        /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.owner_identity\s+FROM\s+anon,\s*authenticated,\s*service_role,\s*PUBLIC;/i
      );
    });

    it('defines is_owner() as SECURITY DEFINER with fixed search_path', () => {
      expect(migrationSql).toMatch(/SECURITY\s+DEFINER/i);
      expect(migrationSql).toMatch(/SET\s+search_path\s*=\s*public,\s*pg_temp/i);
    });

    it('grants EXECUTE on is_owner() to authenticated and revokes from anon/public', () => {
      expect(migrationSql).toMatch(/REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.is_owner\(\)\s+FROM\s+PUBLIC,\s*anon;/i);
      expect(migrationSql).toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.is_owner\(\)\s+TO\s+authenticated;/i);
    });
  });

  describe('3. Audit Log Immutability & Sensitive Data Scrubbing', () => {
    it('defines an immutability trigger preventing UPDATE or DELETE on audit_log', () => {
      expect(migrationSql).toMatch(/CREATE\s+TRIGGER\s+trg_prevent_audit_log_mutation/i);
      expect(migrationSql).toMatch(/BEFORE\s+UPDATE\s+OR\s+DELETE\s+ON\s+public\.audit_log/i);
    });

    it('scrubs PAN, bank account numbers, UPI IDs, phone numbers, tokens, and messages from metadata', () => {
      const rawMetadata = {
        pan: 'ABCDE1234F',
        bank_details: {
          account_number: '50100123456789',
          ifsc: 'HDFC0001234',
        },
        upi_id: 'creator@okaxis',
        phone: '+919876543210',
        token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
        message_text: 'Confidential campaign details',
        content: 'Brand deal terms',
        safe_metric: 'deals_count',
        amount_paise: 500000,
      };

      const sanitized = sanitizeAuditMetadata(rawMetadata);

      // Prohibited sensitive keys must be sanitized
      expect(sanitized.pan).toBe('[REDACTED]');
      expect(sanitized.bank_details).toBe('[REDACTED]');
      expect(sanitized.upi_id).toBe('[REDACTED]');
      expect(sanitized.phone).toBe('[REDACTED]');
      expect(sanitized.token).toBe('[REDACTED]');
      expect(sanitized.message_text).toBe('[REDACTED]');
      expect(sanitized.content).toBe('[REDACTED]');

      // Safe metadata must be preserved
      expect(sanitized.safe_metric).toBe('deals_count');
      expect(sanitized.amount_paise).toBe(500000);
    });
  });
});
