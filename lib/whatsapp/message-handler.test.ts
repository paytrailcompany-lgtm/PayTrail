import { describe, it, expect, vi, beforeEach } from 'vitest';
import { normalizePhoneNumber, processIncomingWhatsAppMessage } from './message-handler';
import * as whatsappClient from './client';
import * as aiExtractor from '@/lib/ai/whatsapp-extractor';

// Mock dependencies
vi.mock('./client', () => ({
  sendWhatsAppTextMessage: vi.fn().mockResolvedValue({ success: true }),
  sendWhatsAppInteractiveButtons: vi.fn().mockResolvedValue({ success: true }),
  downloadWhatsAppMedia: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/lib/ai/whatsapp-extractor', () => ({
  extractDealFromMessage: vi.fn().mockResolvedValue({
    data: {
      brandName: 'Mamaearth',
      amountRupees: 60000,
      deliverables: '1x Reel on Instagram',
      paymentTermsDays: 30,
      dueDate: '2026-12-10',
      confidence: 'high',
      notes: null,
    },
    rawTranscript: '60 thousand from Mamaearth for 1 reel',
    transcriptSnippet: '60 thousand from Mamaearth...',
  }),
}));

// Mock Supabase service client
const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockEq = vi.fn();
const mockMaybeSingle = vi.fn();
const mockSingle = vi.fn();
const mockOrder = vi.fn();
const mockLimit = vi.fn();
const mockGte = vi.fn();
const mockIlike = vi.fn();

const mockSupabase = {
  from: vi.fn(),
};

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => mockSupabase,
}));

describe('WhatsApp Message Handler', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default chain returns
    mockSupabase.from.mockImplementation(() => {
      const builder: Record<string, ReturnType<typeof vi.fn>> = {
        select: vi.fn().mockReturnThis(),
        insert: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        ilike: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(),
        single: vi.fn(),
      };
      return builder;
    });
  });

  describe('normalizePhoneNumber', () => {
    it('normalizes various phone number formats into E.164 standard', () => {
      expect(normalizePhoneNumber('919876543210')).toBe('+919876543210');
      expect(normalizePhoneNumber('+919876543210')).toBe('+919876543210');
      expect(normalizePhoneNumber('+91 98765-43210')).toBe('+919876543210');
      expect(normalizePhoneNumber('+1 (415) 555-2671')).toBe('+14155552671');
    });
  });

  describe('processIncomingWhatsAppMessage - Access & Compliance', () => {
    it('sends onboarding guidance when sender phone is not registered or verified', async () => {
      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      });

      const result = await processIncomingWhatsAppMessage({
        from: '+919999999999',
        id: 'msg_001',
        timestamp: '1700000000',
        type: 'text',
        text: { body: 'Hey, I did a deal for 50k' },
      });

      expect(result.success).toBe(true);
      expect(result.action).toBe('unlinked_notice_sent');
      expect(whatsappClient.sendWhatsAppTextMessage).toHaveBeenCalledWith(
        '+919999999999',
        expect.stringContaining('Welcome to PayTrail')
      );
    });

    it('processes opt-out when sender texts STOP', async () => {
      const mockUpdateFn = vi.fn().mockReturnThis();
      const mockEqFn = vi.fn().mockResolvedValue({ error: null });

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: 'wa-acc-1', user_id: 'user-1', is_verified: true, is_opted_out: false },
            error: null,
          }),
        }),
        update: mockUpdateFn.mockReturnValue({ eq: mockEqFn }),
      });

      const result = await processIncomingWhatsAppMessage({
        from: '+919876543210',
        id: 'msg_002',
        timestamp: '1700000000',
        type: 'text',
        text: { body: 'STOP' },
      });

      expect(result.success).toBe(true);
      expect(result.action).toBe('opted_out');
      expect(whatsappClient.sendWhatsAppTextMessage).toHaveBeenCalledWith(
        '+919876543210',
        expect.stringContaining('unsubscribed')
      );
    });

    it('processes opt-in when sender texts START', async () => {
      const mockUpdateFn = vi.fn().mockReturnThis();
      const mockEqFn = vi.fn().mockResolvedValue({ error: null });

      mockSupabase.from.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({
            data: { id: 'wa-acc-1', user_id: 'user-1', is_verified: true, is_opted_out: true },
            error: null,
          }),
        }),
        update: mockUpdateFn.mockReturnValue({ eq: mockEqFn }),
      });

      const result = await processIncomingWhatsAppMessage({
        from: '+919876543210',
        id: 'msg_003',
        timestamp: '1700000000',
        type: 'text',
        text: { body: 'START' },
      });

      expect(result.success).toBe(true);
      expect(result.action).toBe('opted_in');
      expect(whatsappClient.sendWhatsAppTextMessage).toHaveBeenCalledWith(
        '+919876543210',
        expect.stringContaining('re-subscribed')
      );
    });
  });

  describe('processIncomingWhatsAppMessage - Confirmation & Cancellation Decisions', () => {
    it('cancels deal session when user clicks Cancel button', async () => {
      const mockUpdateFn = vi.fn().mockReturnThis();
      const mockEqFn = vi.fn().mockResolvedValue({ error: null });

      mockSupabase.from.mockImplementation((table: string) => {
        if (table === 'creator_whatsapp_accounts') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'wa-acc-1', user_id: 'user-1', is_verified: true, is_opted_out: false },
                error: null,
              }),
            }),
          };
        }
        if (table === 'whatsapp_deal_sessions') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                id: 'sess-123',
                user_id: 'user-1',
                status: 'pending_confirmation',
                extracted_data: { brandName: 'Boat', amountRupees: 50000 },
              },
              error: null,
            }),
            update: mockUpdateFn.mockReturnValue({ eq: mockEqFn }),
          };
        }
        return {};
      });

      const result = await processIncomingWhatsAppMessage({
        from: '+919876543210',
        id: 'msg_004',
        timestamp: '1700000000',
        type: 'interactive',
        interactive: {
          type: 'button_reply',
          button_reply: { id: 'CANCEL_DEAL_sess-123', title: 'Cancel' },
        },
      });

      expect(result.success).toBe(true);
      expect(result.action).toBe('deal_cancelled');
      expect(whatsappClient.sendWhatsAppTextMessage).toHaveBeenCalledWith(
        '+919876543210',
        expect.stringContaining('Deal discarded')
      );
    });

    it('creates draft deal and milestone when user clicks Save Deal button', async () => {
      mockSupabase.from.mockImplementation((table: string) => {
        if (table === 'creator_whatsapp_accounts') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'wa-acc-1', user_id: 'user-1', is_verified: true, is_opted_out: false },
                error: null,
              }),
            }),
          };
        }
        if (table === 'whatsapp_deal_sessions') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                id: 'sess-456',
                user_id: 'user-1',
                status: 'pending_confirmation',
                extracted_data: {
                  brandName: 'Mamaearth',
                  amountRupees: 40000,
                  deliverables: '2x Reels',
                  paymentTermsDays: 30,
                  dueDate: '2026-12-05',
                },
              },
              error: null,
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ error: null }),
            }),
          };
        }
        if (table === 'brands') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            ilike: vi.fn().mockReturnThis(),
            limit: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'brand-999', name: 'Mamaearth' },
              error: null,
            }),
          };
        }
        if (table === 'deals') {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'deal-new-777' },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'milestones') {
          return {
            insert: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        return {};
      });

      const result = await processIncomingWhatsAppMessage({
        from: '+919876543210',
        id: 'msg_005',
        timestamp: '1700000000',
        type: 'interactive',
        interactive: {
          type: 'button_reply',
          button_reply: { id: 'CONFIRM_DEAL_sess-456', title: 'Save Deal' },
        },
      });

      expect(result.success).toBe(true);
      expect(result.action).toBe('deal_created');
      expect(whatsappClient.sendWhatsAppTextMessage).toHaveBeenCalledWith(
        '+919876543210',
        expect.stringContaining('Deal created successfully as Draft!')
      );
    });
  });

  describe('processIncomingWhatsAppMessage - Plan Quota Enforcement', () => {
    it('blocks free tier accounts and replies with upgrade information', async () => {
      mockSupabase.from.mockImplementation((table: string) => {
        if (table === 'creator_whatsapp_accounts') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'wa-acc-free', user_id: 'user-free', is_verified: true, is_opted_out: false },
                error: null,
              }),
            }),
          };
        }
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { plan: 'free' },
                error: null,
              }),
            }),
          };
        }
        return {};
      });

      const result = await processIncomingWhatsAppMessage({
        from: '+919876543210',
        id: 'msg_006',
        timestamp: '1700000000',
        type: 'text',
        text: { body: 'Brand deal 30k for Nike' },
      });

      expect(result.success).toBe(true);
      expect(result.action).toBe('quota_blocked_free_tier');
      expect(whatsappClient.sendWhatsAppTextMessage).toHaveBeenCalledWith(
        '+919876543210',
        expect.stringContaining('Basic & Pro plans')
      );
    });
  });
});
