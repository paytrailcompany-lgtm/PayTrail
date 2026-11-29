import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleInboundVerificationMessage } from './verification-handler';
import {
  computePhoneNumberHash,
  hashVerificationCode,
} from './verification';

// Mock dependencies
const mockSendWhatsAppTextMessage = vi.fn().mockResolvedValue({ success: true, messageId: 'wa_mock_msg' });
vi.mock('@/lib/whatsapp/client', () => ({
  sendWhatsAppTextMessage: (...args: unknown[]) => mockSendWhatsAppTextMessage(...args),
}));

const mockLogAuditEvent = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/audit', () => ({
  logAuditEvent: (...args: unknown[]) => mockLogAuditEvent(...args),
}));

const mockSendSecurityAlert = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/security/alerts', () => ({
  sendSecurityAlert: (...args: unknown[]) => mockSendSecurityAlert(...args),
}));

// Mock Supabase service client
let mockDbVerifRow: Record<string, unknown> | null = null;
let mockDbProfileRow: Record<string, unknown> | null = null;
let mockDbOptedOutRow: Record<string, unknown> | null = null;
let mockAuthUserEmail: string | null = null;
let mockVerifUpdatePayload: Record<string, unknown> | null = null;
let mockProfileUpdatePayload: Record<string, unknown> | null = null;

const createMockSupabase = () => ({
  from: (table: string) => {
    if (table === 'whatsapp_verifications') {
      return {
        select: () => ({
          eq: (col1: string, val1: unknown) => ({
            eq: (col2: string, val2: unknown) => ({
              order: () => ({
                limit: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({ data: mockDbVerifRow, error: null }),
                }),
              }),
            }),
          }),
        }),
        update: (payload: Record<string, unknown>) => {
          mockVerifUpdatePayload = payload;
          return {
            eq: vi.fn().mockResolvedValue({ error: null }),
          };
        },
      };
    }
    if (table === 'creator_whatsapp_accounts') {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({ data: mockDbOptedOutRow, error: null }),
            }),
          }),
        }),
        upsert: vi.fn().mockResolvedValue({ error: null }),
      };
    }
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: mockDbProfileRow, error: null }),
          }),
        }),
        update: (payload: Record<string, unknown>) => {
          mockProfileUpdatePayload = payload;
          return {
            eq: vi.fn().mockResolvedValue({ error: null }),
          };
        },
      };
    }
    return {
      select: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ data: null, error: null }) }),
    };
  },
  auth: {
    admin: {
      getUserById: vi.fn().mockImplementation((_id: string) =>
        Promise.resolve({
          data: {
            user: { email: mockAuthUserEmail || 'creator@example.com' },
          },
        })
      ),
    },
  },
});

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => createMockSupabase(),
}));

describe('Inbound WhatsApp Verification Handler (Step 3)', () => {
  const testPhone = '+919876543210';
  const testPhoneHash = computePhoneNumberHash(testPhone);
  const testCode = 'C4K92P';
  const testCodeHash = hashVerificationCode(testCode);

  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifUpdatePayload = null;
    mockProfileUpdatePayload = null;
    mockDbOptedOutRow = null;
    mockDbProfileRow = null;
    mockAuthUserEmail = 'creator@example.com';
    delete process.env.OWNER_EMAIL;

    // Default valid pending verification
    mockDbVerifRow = {
      id: 'verif_123',
      user_id: 'user_alice_456',
      number_hash: testPhoneHash,
      number_encrypted: 'v1:mock_encrypted_phone',
      code_hash: testCodeHash,
      expires_at: new Date(Date.now() + 600000).toISOString(),
      attempts: 0,
      status: 'pending',
    };
  });

  it('successfully verifies when code and sender phone match exactly', async () => {
    const res = await handleInboundVerificationMessage({
      senderPhone: testPhone,
      textBody: `VERIFY ${testCode}`,
      messageId: 'msg_001',
    });

    expect(res.success).toBe(true);
    expect(res.action).toBe('verified');
    expect(res.userId).toBe('user_alice_456');

    // Verification marked verified
    expect(mockVerifUpdatePayload?.status).toBe('verified');
    expect(mockVerifUpdatePayload?.attempts).toBe(1);

    // Profile updated with encrypted number and consent
    expect(mockProfileUpdatePayload?.whatsapp_number_encrypted).toBe('v1:mock_encrypted_phone');
    expect(mockProfileUpdatePayload?.whatsapp_number_hash).toBe(testPhoneHash);
    expect(mockProfileUpdatePayload?.whatsapp_verified_at).toBeTruthy();
    expect(mockProfileUpdatePayload?.whatsapp_consent_at).toBeTruthy();

    // Confirmation message sent
    expect(mockSendWhatsAppTextMessage).toHaveBeenCalledWith(
      testPhone,
      expect.stringContaining('Verification Successful')
    );

    // Audit log written
    expect(mockLogAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user_alice_456',
        action: 'update_profile',
      })
    );
  });

  it('rejects verification with number mismatch when code is sent from a different number', async () => {
    const attackerPhone = '+919999999999';

    const res = await handleInboundVerificationMessage({
      senderPhone: attackerPhone,
      textBody: `VERIFY ${testCode}`,
      messageId: 'msg_002',
    });

    expect(res.success).toBe(false);
    expect(res.action).toBe('number_mismatch');

    // Verification status remains pending, but attempts incremented
    expect(mockVerifUpdatePayload?.attempts).toBe(1);
    expect(mockVerifUpdatePayload?.status).toBe('pending');

    // Profile NOT touched
    expect(mockProfileUpdatePayload).toBeNull();

    // Failure message dispatched to attacker
    expect(mockSendWhatsAppTextMessage).toHaveBeenCalledWith(
      attackerPhone,
      expect.stringContaining('Verification failed')
    );
  });

  it('rejects and marks expired when code has passed 10-minute validity', async () => {
    mockDbVerifRow = {
      ...mockDbVerifRow,
      expires_at: new Date(Date.now() - 1000).toISOString(), // in the past
    };

    const res = await handleInboundVerificationMessage({
      senderPhone: testPhone,
      textBody: `VERIFY ${testCode}`,
      messageId: 'msg_003',
    });

    expect(res.success).toBe(false);
    expect(res.action).toBe('verification_expired');
    expect(mockVerifUpdatePayload?.status).toBe('expired');
  });

  it('rejects when attempts limit (5) has been reached', async () => {
    mockDbVerifRow = {
      ...mockDbVerifRow,
      attempts: 5,
    };

    const res = await handleInboundVerificationMessage({
      senderPhone: testPhone,
      textBody: `VERIFY ${testCode}`,
      messageId: 'msg_004',
    });

    expect(res.success).toBe(false);
    expect(res.action).toBe('max_attempts_exceeded');
    expect(mockVerifUpdatePayload?.status).toBe('failed');
  });

  it('rejects unknown or invalid code format', async () => {
    const res = await handleInboundVerificationMessage({
      senderPhone: testPhone,
      textBody: 'VERIFY INVALID!',
      messageId: 'msg_005',
    });

    expect(res.success).toBe(false);
    expect(res.action).toBe('invalid_code_format');
  });

  it('rejects when code is not found in database', async () => {
    mockDbVerifRow = null;

    const res = await handleInboundVerificationMessage({
      senderPhone: testPhone,
      textBody: 'VERIFY 999999',
      messageId: 'msg_006',
    });

    expect(res.success).toBe(false);
    expect(res.action).toBe('verification_code_not_found');
  });

  it('rejects verification if the phone number is opted-out (must reply START first)', async () => {
    mockDbOptedOutRow = {
      id: 'acc_opted_out',
      is_opted_out: true,
    };

    const res = await handleInboundVerificationMessage({
      senderPhone: testPhone,
      textBody: `VERIFY ${testCode}`,
      messageId: 'msg_007',
    });

    expect(res.success).toBe(false);
    expect(res.action).toBe('number_opted_out');
    expect(mockSendWhatsAppTextMessage).toHaveBeenCalledWith(
      testPhone,
      expect.stringContaining('Reply START first')
    );
  });

  it('rejects without account enumeration if number is already linked elsewhere', async () => {
    mockDbProfileRow = {
      id: 'different_user_789',
    };

    const res = await handleInboundVerificationMessage({
      senderPhone: testPhone,
      textBody: `VERIFY ${testCode}`,
      messageId: 'msg_008',
    });

    expect(res.success).toBe(false);
    expect(res.action).toBe('already_linked_elsewhere');
    expect(mockVerifUpdatePayload?.status).toBe('failed');
    expect(mockSendWhatsAppTextMessage).toHaveBeenCalledWith(
      testPhone,
      expect.stringContaining('Unable to link')
    );
  });

  it('rejects verification attempts for owner/admin account when strict policy is enabled', async () => {
    process.env.BLOCK_OWNER_WHATSAPP_LINKING = 'true';
    process.env.OWNER_EMAIL = 'admin@paytrail.in';
    mockAuthUserEmail = 'admin@paytrail.in';

    const res = await handleInboundVerificationMessage({
      senderPhone: testPhone,
      textBody: `VERIFY ${testCode}`,
      messageId: 'msg_009',
    });

    expect(res.success).toBe(false);
    expect(res.action).toBe('owner_account_excluded');
    expect(mockVerifUpdatePayload?.status).toBe('failed');
    delete process.env.BLOCK_OWNER_WHATSAPP_LINKING;
  });
});
