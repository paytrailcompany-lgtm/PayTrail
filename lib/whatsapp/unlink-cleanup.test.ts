import { describe, it, expect, vi, beforeEach } from 'vitest';
import { unlinkWhatsAppAccountAction } from '@/app/(dashboard)/settings/whatsapp/actions';
import { cleanupExpiredWhatsAppVerifications } from '@/lib/whatsapp/verification';

// Mock next/cache
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

// Mock next/headers
vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue(new Headers()),
  cookies: vi.fn().mockResolvedValue({ get: () => undefined }),
}));

// Mock audit log
const mockLogAuditEvent = vi.fn().mockResolvedValue(undefined);
vi.mock('@/lib/audit', () => ({
  logAuditEvent: (...args: unknown[]) => mockLogAuditEvent(...args),
}));

let mockUser: { id: string; email: string } | null = { id: 'user_alice_456', email: 'alice@example.com' };
let mockProfileUpdate: Record<string, unknown> | null = null;
let mockDealsSelect: unknown[] = [{ id: 'deal_1' }];
let mockMilestonesUpdate: Record<string, unknown> | null = null;
let mockSessionsUpdate: Record<string, unknown> | null = null;

const createMockSupabase = () => ({
  from: (table: string) => {
    if (table === 'profiles') {
      return {
        update: (payload: Record<string, unknown>) => {
          mockProfileUpdate = payload;
          return { eq: vi.fn().mockResolvedValue({ error: null }) };
        },
      };
    }
    if (table === 'creator_whatsapp_accounts') {
      return {
        delete: () => ({ eq: vi.fn().mockResolvedValue({ error: null }) }),
      };
    }
    if (table === 'whatsapp_verifications') {
      return {
        update: () => ({
          eq: () => ({
            eq: vi.fn().mockResolvedValue({ error: null }),
            lt: () => ({
              select: vi.fn().mockResolvedValue({ data: [{ id: 'v1' }], error: null }),
            }),
          }),
        }),
        delete: () => ({
          in: () => ({
            lt: () => ({
              select: vi.fn().mockResolvedValue({ data: [{ id: 'v_old_1' }, { id: 'v_old_2' }], error: null }),
            }),
          }),
        }),
      };
    }
    if (table === 'whatsapp_deal_sessions') {
      return {
        update: (payload: Record<string, unknown>) => {
          mockSessionsUpdate = payload;
          return {
            eq: () => ({ eq: vi.fn().mockResolvedValue({ error: null }) }),
          };
        },
      };
    }
    if (table === 'deals') {
      return {
        select: () => ({ eq: vi.fn().mockResolvedValue({ data: mockDealsSelect, error: null }) }),
      };
    }
    if (table === 'milestones') {
      return {
        update: (payload: Record<string, unknown>) => {
          mockMilestonesUpdate = payload;
          return {
            in: () => ({
              eq: () => ({ eq: vi.fn().mockResolvedValue({ error: null }) }),
            }),
          };
        },
      };
    }
    return {
      select: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ data: null, error: null }) }),
    };
  },
  auth: {
    getUser: vi.fn().mockImplementation(() => Promise.resolve({ data: { user: mockUser } })),
  },
});

vi.mock('@/lib/supabase/server', () => ({
  createClient: () => createMockSupabase(),
}));

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => createMockSupabase(),
}));

describe('WhatsApp Unlink & Scheduled Cleanup Engine (Step 4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = { id: 'user_alice_456', email: 'alice@example.com' };
    mockProfileUpdate = null;
    mockMilestonesUpdate = null;
    mockSessionsUpdate = null;
    mockDealsSelect = [{ id: 'deal_1' }];
  });

  describe('unlinkWhatsAppAccountAction', () => {
    it('requires an active authenticated session', async () => {
      mockUser = null;
      const res = await unlinkWhatsAppAccountAction();
      expect(res.error).toContain('session has expired');
    });

    it('clears verified columns from profile and cancels pending WhatsApp reminders and voice sessions', async () => {
      const res = await unlinkWhatsAppAccountAction();

      expect(res.success).toBe(true);

      // 1. Profile verified columns cleared
      expect(mockProfileUpdate?.whatsapp_number_encrypted).toBeNull();
      expect(mockProfileUpdate?.whatsapp_number_hash).toBeNull();
      expect(mockProfileUpdate?.whatsapp_verified_at).toBeNull();
      expect(mockProfileUpdate?.whatsapp_consent_at).toBeNull();

      // 2. Pending voice deal sessions cancelled
      expect(mockSessionsUpdate?.status).toBe('cancelled');

      // 3. Pending milestones WhatsApp reminders disabled
      expect(mockMilestonesUpdate?.whatsapp_enabled).toBe(false);

      // 4. Audit log entry recorded
      expect(mockLogAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user_alice_456',
          action: 'update_profile',
          metadata: expect.objectContaining({
            change: 'unlink_whatsapp',
            cancelledReminders: true,
          }),
        })
      );
    });
  });

  describe('cleanupExpiredWhatsAppVerifications', () => {
    it('marks pending verifications past expires_at as expired and purges ancient records', async () => {
      const res = await cleanupExpiredWhatsAppVerifications();

      expect(res.expiredCount).toBe(1);
      expect(res.deletedCount).toBe(2);
    });
  });
});
