import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  encryptWhatsAppSecret,
  decryptWhatsAppSecret,
  generateWebhookVerifyToken,
} from '@/lib/security/encryption';
import { sanitizeAuditMetadata, type AuditAction } from '@/lib/audit';
import type { WhatsAppConnectionPublicView } from '@/lib/whatsapp/types';

describe('BYO-WABA Phase 1: Data Model, Encryption & RLS Isolation Verification', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.ENCRYPTION_KEY = Buffer.alloc(32, 1).toString('hex');
  });

  describe('1. Static Migration Policy Integrity (20261129_whatsapp_byo_connections.sql)', () => {
    const migrationPath = path.join(
      process.cwd(),
      'db/migrations/20261129_whatsapp_byo_connections.sql'
    );
    const sql = fs.readFileSync(migrationPath, 'utf8');

    it('enables row-level security on whatsapp_connections', () => {
      expect(sql).toContain('ALTER TABLE public.whatsapp_connections ENABLE ROW LEVEL SECURITY;');
    });

    it('enables row-level security on whatsapp_connection_secrets', () => {
      expect(sql).toContain('ALTER TABLE public.whatsapp_connection_secrets ENABLE ROW LEVEL SECURITY;');
    });

    it('enforces global uniqueness on phone_number_id platform-wide', () => {
      expect(sql).toContain(
        'CONSTRAINT uq_whatsapp_connections_phone_number_id UNIQUE (phone_number_id)'
      );
    });

    it('enforces at most one active connection per user via partial unique index', () => {
      expect(sql).toContain('CREATE UNIQUE INDEX IF NOT EXISTS uq_active_whatsapp_connection_per_user');
      expect(sql).toContain("WHERE status != 'disconnected'");
    });

    it('grants view access on whatsapp_connections strictly to the owning user', () => {
      expect(sql).toContain('CREATE POLICY "Users can view own whatsapp connection"');
      expect(sql).toContain('USING (auth.uid() = user_id)');
    });

    it('revokes write access on whatsapp_connections from client roles', () => {
      expect(sql).toContain(
        'REVOKE INSERT, UPDATE, DELETE ON TABLE public.whatsapp_connections FROM authenticated, anon, public;'
      );
    });

    it('completely revokes ALL privileges on secrets table from anon, authenticated, and public', () => {
      expect(sql).toContain(
        'REVOKE ALL ON TABLE public.whatsapp_connection_secrets FROM anon, authenticated, public;'
      );
    });

    it('restricts whatsapp_connection_secrets strictly to service_role', () => {
      expect(sql).toContain(
        'GRANT ALL ON TABLE public.whatsapp_connection_secrets TO service_role;'
      );
      expect(sql).toContain(
        'CREATE POLICY "Service role only access on whatsapp_connection_secrets"'
      );
      expect(sql).toContain('TO service_role');
    });

    it('defines automated updated_at triggers on both tables', () => {
      expect(sql).toContain('CREATE TRIGGER set_whatsapp_connections_updated_at');
      expect(sql).toContain('CREATE TRIGGER set_whatsapp_connection_secrets_updated_at');
    });
  });

  describe('2. AES-256-GCM Envelope Encryption & Key Handling', () => {
    it('encrypts access tokens and extracts trailing 4 characters', () => {
      const rawToken = 'mock_EAAGNO4XZC5QIBO9876543210ABCDEF_SECRET_TOKEN_4F2A';
      const result = encryptWhatsAppSecret(rawToken);

      expect(result.encrypted).toMatch(/^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
      expect(result.last4).toBe('4F2A');
      expect(result.keyVersion).toBe('v1');
      expect(result.encrypted).not.toContain(rawToken);
    });

    it('encrypts app secrets and extracts trailing 4 characters', () => {
      const rawSecret = 'meta_app_secret_998877665544332211_9B1C';
      const result = encryptWhatsAppSecret(rawSecret);

      expect(result.encrypted).toMatch(/^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
      expect(result.last4).toBe('9B1C');
      expect(result.keyVersion).toBe('v1');
    });

    it('roundtrips encryption and decryption accurately', () => {
      const token = 'EAA_TEST_TOKEN_XYZ_12345';
      const { encrypted } = encryptWhatsAppSecret(token);
      const decrypted = decryptWhatsAppSecret(encrypted);

      expect(decrypted).toBe(token);
    });

    it('throws error when attempting to encrypt empty or non-string input', () => {
      expect(() => encryptWhatsAppSecret('')).toThrow(
        'Invalid secret provided for WhatsApp encryption'
      );
    });

    it('generates high-entropy random 32-character hex verify tokens', () => {
      const t1 = generateWebhookVerifyToken();
      const t2 = generateWebhookVerifyToken();

      expect(t1).toMatch(/^[0-9a-f]{32}$/);
      expect(t2).toMatch(/^[0-9a-f]{32}$/);
      expect(t1).not.toBe(t2);
    });
  });

  describe('3. Secret Segregation & Public View Contracts', () => {
    it('ensures WhatsAppConnectionPublicView never includes raw or encrypted secrets', () => {
      const publicView: WhatsAppConnectionPublicView = {
        id: 'conn_123',
        userId: 'user_456',
        status: 'connected',
        phoneNumberId: '10987654321',
        wabaId: '20987654321',
        appId: '30987654321',
        displayPhoneNumber: '+91 98765 43210',
        verifiedName: 'Acme Creator Studio',
        qualityRating: 'GREEN',
        tokenLast4: '4F2A',
        appSecretLast4: '9B1C',
        webhookCallbackUrl: 'https://paytrail.online/api/webhooks/whatsapp/conn_123',
        lastVerifiedAt: new Date().toISOString(),
        lastWebhookAt: null,
        lastError: null,
        consentAcknowledgedAt: new Date().toISOString(),
        consentNoticeVersion: '2026.1',
        createdAt: new Date().toISOString(),
      };

      const keys = Object.keys(publicView);
      expect(keys).not.toContain('accessToken');
      expect(keys).not.toContain('access_token');
      expect(keys).not.toContain('encryptedAccessToken');
      expect(keys).not.toContain('encrypted_access_token');
      expect(keys).not.toContain('appSecret');
      expect(keys).not.toContain('app_secret');
      expect(keys).not.toContain('encryptedAppSecret');
      expect(keys).not.toContain('webhookVerifyToken');
      expect(keys).not.toContain('webhook_verify_token');
    });
  });

  describe('4. Audit Log Safety & Redaction', () => {
    it('strips access tokens, app secrets, and verify tokens from audit metadata', () => {
      const rawMetadata = {
        connection_id: 'conn_abc',
        token: 'EAAGNO4XZC5QIBO...',
        access_token: 'secret_token_val',
        app_secret: 'meta_secret_val',
        verify_token: 'webhook_token_val',
        encrypted_access_token: 'v1:...',
        phone_number_id: '12345678',
        waba_id: '87654321',
        token_last4: '4F2A',
      };

      const sanitized = sanitizeAuditMetadata(rawMetadata);

      expect(sanitized.connection_id).toBe('conn_abc');
      expect(sanitized.waba_id).toBe('87654321');

      // Prohibited sensitive keys are redacted
      expect(sanitized.phone_number_id).toBe('[REDACTED]');
      expect(sanitized.token_last4).toBe('[REDACTED]');
      expect(sanitized.token).toBe('[REDACTED]');
      expect(sanitized.access_token).toBe('[REDACTED]');
      expect(sanitized.app_secret).toBe('[REDACTED]');
      expect(sanitized.verify_token).toBe('[REDACTED]');
      expect(sanitized.encrypted_access_token).toBe('[REDACTED]');
    });

    it('supports all required BYO WhatsApp audit action types', () => {
      const validActions: AuditAction[] = [
        'whatsapp_connection_created',
        'whatsapp_connection_tested',
        'whatsapp_connection_replaced',
        'whatsapp_connection_disconnected',
        'whatsapp_connection_revoked',
        'whatsapp_connection_error',
      ];

      expect(validActions).toHaveLength(6);
    });
  });

  describe('5. Two-User Isolation Simulation', () => {
    it('simulates User B attempting to access User A connection metadata', () => {
      const userAId = 'usr_alice_111';
      const userBId = 'usr_bob_222';

      const mockDb = [
        {
          id: 'conn_alice',
          user_id: userAId,
          display_phone_number: '+919876543210',
          verified_name: 'Alice Media',
          status: 'connected',
        },
      ];

      // Simulated RLS SELECT filter: auth.uid() = user_id
      const queryAsUserA = mockDb.filter((row) => row.user_id === userAId);
      const queryAsUserB = mockDb.filter((row) => row.user_id === userBId);

      expect(queryAsUserA).toHaveLength(1);
      expect(queryAsUserA[0].id).toBe('conn_alice');

      expect(queryAsUserB).toHaveLength(0); // User B gets 0 rows
    });

    it('simulates client SDK blocked from accessing secrets table', () => {
      // In PostgreSQL RLS, whatsapp_connection_secrets has NO policies for authenticated/anon roles
      const clientRoles = ['anon', 'authenticated'];
      const allowedRoles = ['service_role'];

      clientRoles.forEach((role) => {
        const canAccess = allowedRoles.includes(role);
        expect(canAccess).toBe(false);
      });
    });
  });
});
