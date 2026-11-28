import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import * as fs from 'node:fs';
import * as path from 'node:path';

// 1. Cookie store mock for View-As and Admin Session verification
const mockCookieStore = new Map<string, { value: string }>();
const mockDeleteCookie = vi.fn((name: string) => mockCookieStore.delete(name));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => mockCookieStore.get(name),
    getAll: () => Array.from(mockCookieStore.entries()).map(([name, v]) => ({ name, value: v.value })),
    set: (name: string, value: string) => mockCookieStore.set(name, { value }),
    delete: mockDeleteCookie,
  })),
  headers: vi.fn(async () => new Headers({ 'x-forwarded-for': '203.0.113.55' })),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

const mockResetPasswordForEmail = vi.fn().mockResolvedValue({ data: {}, error: null });
const mockSignUp = vi.fn();
const mockGetUser = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
      signUp: mockSignUp,
      resetPasswordForEmail: mockResetPasswordForEmail,
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
  })),
}));

vi.mock('@/lib/security/ratelimit', () => ({
  rateLimitAuth: vi.fn().mockResolvedValue({ success: true, limit: 5, remaining: 4, reset: Date.now() + 60000 }),
  rateLimitAdmin: vi.fn().mockResolvedValue({ success: true, limit: 5, remaining: 4, reset: Date.now() + 60000 }),
  rateLimitPortal: vi.fn().mockResolvedValue({ success: true, limit: 30, remaining: 29, reset: Date.now() + 60000 }),
  rateLimitReminders: vi.fn().mockResolvedValue({ success: true, limit: 10, remaining: 9, reset: Date.now() + 60000 }),
  rateLimitInvoices: vi.fn().mockResolvedValue({ success: true, limit: 20, remaining: 19, reset: Date.now() + 60000 }),
  rateLimitCheckout: vi.fn().mockResolvedValue({ success: true, limit: 10, remaining: 9, reset: Date.now() + 60000 }),
  rateLimitWhatsAppVerification: vi.fn().mockResolvedValue({ success: true, limit: 5, remaining: 4, reset: Date.now() + 60000 }),
  checkRateLimit: vi.fn().mockResolvedValue({ success: true, limit: 15, remaining: 14, reset: Date.now() + 60000 }),
}));

vi.mock('@/lib/security/alerts', () => ({
  sendSecurityAlert: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/security/admin-alerts', () => ({
  sendAdminSecurityAlert: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/audit', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

const mockGetVerifiedAdminContext = vi.fn();
vi.mock('@/lib/security/admin-guard', () => ({
  getVerifiedAdminContext: (...args: unknown[]) => mockGetVerifiedAdminContext(...args),
  assertFreshMfaForSensitiveAction: vi.fn(),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
    },
  })),
}));

import { updateSession } from '@/lib/supabase/middleware';
import robots from '@/app/robots';
import { sealViewAsSession } from '@/lib/security/view-as';
import { signupAction, requestPasswordResetAction } from '@/app/(auth)/actions';
import { exitViewAsSessionAction } from '@/app/(admin)/admin/users/actions';
import { createBrandAction, updateContactAction } from '@/app/(dashboard)/brands/actions';
import { saveDealMilestonesAction } from '@/app/(dashboard)/deals/[id]/milestones/actions';
import {
  recordPaymentAction,
  resolveDisputeAction,
  markMilestoneDisputedAction,
} from '@/app/(dashboard)/deals/[id]/payments/actions';
import { sendManualReminderAction } from '@/app/(dashboard)/deals/[id]/reminders/actions';
import { completeOnboardingAction } from '@/app/(dashboard)/onboarding/actions';
import { updateProfileSettingsAction, revealSensitiveFieldAction } from '@/app/(dashboard)/settings/actions';
import { cancelUserSubscriptionAction } from '@/app/(dashboard)/settings/billing/actions';
import { updateGetPaidSettingsAction } from '@/app/(dashboard)/settings/get-paid/actions';
import { exportUserDataAction, deleteAccountAction } from '@/app/(dashboard)/settings/privacy-actions';
import { startWhatsAppVerificationAction } from '@/app/(dashboard)/settings/whatsapp/actions';
import { disconnectWabaAccountAction } from '@/app/(dashboard)/settings/integrations/whatsapp/actions';
import { generateCaptionsAction, createStudioFolderAction } from '@/app/(dashboard)/studio/actions';
import { initiateCheckoutAction } from '@/app/checkout/actions';

describe('Phase 2 Group B: Auth, Admin Lockdown, View-As, & Isolation Verification', () => {
  const OWNER_ID = '11111111-1111-4111-8111-111111111111';
  const USER_A = '22222222-2222-4222-8222-222222222222';

  beforeEach(() => {
    vi.clearAllMocks();
    mockCookieStore.clear();
    process.env.OWNER_USER_ID = OWNER_ID;
    process.env.OWNER_EMAIL = 'owner@paytrail.today';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mock.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'mock-anon-key-payload-string';
    process.env.NEXT_PUBLIC_APP_URL = 'https://paytrail.today';
  });

  it('passes /not-found and /_not-found without redirecting to /login?redirectTo=%2Fnot-found', async () => {
    const res1 = await updateSession(new NextRequest(new URL('/not-found', 'https://paytrail.today')));
    const res2 = await updateSession(new NextRequest(new URL('/_not-found', 'https://paytrail.today')));

    expect(res1.status).toBe(200);
    expect(res1.headers.get('location')).toBeNull();
    expect(res2.status).toBe(200);
    expect(res2.headers.get('location')).toBeNull();
  });

  it('does not leak /admin routes inside robots.txt', () => {
    const cfg = robots();
    const rules = Array.isArray(cfg.rules) ? cfg.rules[0] : cfg.rules;
    const disallow = Array.isArray(rules.disallow) ? rules.disallow : [rules.disallow];
    expect(disallow.join(',')).not.toContain('/admin');
  });

  it('enforces admin verification in exitViewAsSessionAction before clearing cookie', async () => {
    mockGetVerifiedAdminContext.mockRejectedValueOnce(new Error('NEXT_NOT_FOUND'));
    await expect(exitViewAsSessionAction()).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockDeleteCookie).not.toHaveBeenCalled();

    mockGetVerifiedAdminContext.mockResolvedValueOnce({ user: { id: OWNER_ID } });
    await expect(exitViewAsSessionAction()).rejects.toThrow('NEXT_REDIRECT:/admin/users');
    expect(mockDeleteCookie).toHaveBeenCalledWith('pt-view-as');
  });

  it('blocks ALL dashboard mutation & PII-reveal actions when sealed View-As session is active', async () => {
    const sealed = sealViewAsSession({
      owner_id: OWNER_ID,
      target_user_id: USER_A,
      target_handle: 'creator_a',
      started_at: Date.now(),
      expires_at: Date.now() + 10 * 60 * 1000,
    });
    mockCookieStore.set('pt-view-as', { value: sealed });

    const fd = new FormData();
    await expect(createBrandAction(fd)).rejects.toThrow(/Read-only View-As/);
    await expect(updateContactAction('id', fd)).rejects.toThrow(/Read-only View-As/);
    await expect(saveDealMilestonesAction('id', [])).rejects.toThrow(/Read-only View-As/);
    await expect(recordPaymentAction(fd)).rejects.toThrow(/Read-only View-As/);
    await expect(sendManualReminderAction('m', 'd')).rejects.toThrow(/Read-only View-As/);
    await expect(completeOnboardingAction(null, fd)).rejects.toThrow(/Read-only View-As/);
    await expect(updateProfileSettingsAction(fd)).rejects.toThrow(/Read-only View-As/);
    await expect(revealSensitiveFieldAction('pan')).rejects.toThrow(/Read-only View-As/);
    await expect(cancelUserSubscriptionAction()).rejects.toThrow(/Read-only View-As/);
    await expect(updateGetPaidSettingsAction({} as never)).rejects.toThrow(/Read-only View-As/);
    await expect(exportUserDataAction()).rejects.toThrow(/Read-only View-As/);
    await expect(deleteAccountAction('DELETE MY ACCOUNT')).rejects.toThrow(/Read-only View-As/);
    await expect(startWhatsAppVerificationAction({ phone: '+919876543210' })).rejects.toThrow(/Read-only View-As/);
    await expect(disconnectWabaAccountAction()).rejects.toThrow(/Read-only View-As/);
    await expect(generateCaptionsAction({})).rejects.toThrow(/Read-only View-As/);
    await expect(createStudioFolderAction('test')).rejects.toThrow(/Read-only View-As/);
    await expect(initiateCheckoutAction('pro', 'monthly', {} as never)).rejects.toThrow(/Read-only View-As/);
  });

  it('prevents account enumeration in signupAction and requestPasswordResetAction', async () => {
    mockSignUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: 'User already registered', code: 'user_already_exists' },
    });

    const fd = new FormData();
    fd.set('fullName', 'Existing User');
    fd.set('businessName', 'Creator Studio');
    fd.set('email', 'existing-customer@example.com');
    fd.set('password', 'StrongPass123');
    fd.set('isAdult', 'on');
    fd.set('acceptTermsAndPrivacy', 'on');

    const signupRes = await signupAction(null, fd);
    expect(signupRes.success).toBe(true);
    expect(signupRes.error).toBeUndefined();

    const resetFd = new FormData();
    resetFd.set('email', 'nobody@example.com');
    const resetRes = await requestPasswordResetAction(null, resetFd);
    expect(resetRes.success).toBe(true);
    expect(mockResetPasswordForEmail).toHaveBeenCalledWith(
      'nobody@example.com',
      expect.objectContaining({
        redirectTo: 'https://paytrail.today/auth/callback?next=/update-password',
      })
    );
  });

  it('verifies SQL hardening migration closes RPC, search_path, and anon PostgREST gaps', () => {
    const migPath = path.resolve(
      process.cwd(),
      'db/migrations/20261110_phase2_group_b_rls_and_rpc_hardening.sql'
    );
    const sql = fs.readFileSync(migPath, 'utf8');

    expect(sql).toContain('SET search_path = public, pg_temp');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.anonymize_and_deactivate_creator_account(UUID) FROM PUBLIC, anon, authenticated;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.increment_studio_usage(UUID, TEXT, DATE, INT) FROM PUBLIC, anon, authenticated;');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.increment_link_page_views(TEXT) FROM PUBLIC, anon, authenticated;');
    expect(sql).toContain('REVOKE SELECT ON public.creator_link_pages FROM anon;');
    expect(sql).toContain('REVOKE INSERT ON public.link_page_abuse_reports FROM anon, authenticated;');
    expect(sql).toContain('REVOKE INSERT ON public.support_inquiries FROM anon;');
    expect(sql).toContain('WITH CHECK (auth.uid() = user_id AND user_id IS NOT NULL)');
    expect(sql).toContain('TO service_role');
  });

  it('verifies message-handler scopes brand lookups to userId or public brands (no cross-tenant .limit(1))', () => {
    const handlerPath = path.resolve(process.cwd(), 'lib/whatsapp/message-handler.ts');
    const src = fs.readFileSync(handlerPath, 'utf8');
    expect(src).toContain(".eq('created_by', userId)");
    expect(src).toContain(".is('created_by', null)");
    expect(src).not.toContain('fallbackBrand');
  });

  it('rejects cross-tenant dispute resolution in resolveDisputeAction and markMilestoneDisputedAction', async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: USER_A } },
      error: null,
    });

    const foreignDealId = '33333333-3333-4333-8333-333333333333';
    const foreignMilestoneId = '44444444-4444-4444-8444-444444444444';

    // When deal query returns null for User A
    const res = await resolveDisputeAction(foreignMilestoneId, foreignDealId);
    expect(res.error).toBe('Deal not found or unauthorized.');
    expect(res.success).toBeUndefined();

    // Dispute marking on non-owned deal
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: USER_A } },
      error: null,
    });
    const fd = new FormData();
    fd.set('dealId', foreignDealId);
    fd.set('milestoneId', foreignMilestoneId);
    fd.set('reason', 'Payment not received on time');

    const disputeRes = await markMilestoneDisputedAction(fd);
    expect(disputeRes.error).toBe('Deal not found or unauthorized.');
  });
});
