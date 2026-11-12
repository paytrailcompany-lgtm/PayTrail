import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  isViewAsActive,
  assertNotViewAsReadOnly,
  getViewAsSession,
  sealViewAsSession,
} from './view-as';

const mockCookiesStore: Map<string, { value: string }> = new Map();

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => mockCookiesStore.get(name),
  })),
}));

describe('View-As Read-Only Isolation Guard', () => {
  const OWNER_ID = '11111111-1111-4111-8111-111111111111';
  const TARGET_ID = '22222222-2222-4222-8222-222222222222';
  const prevOwnerEnv = process.env.OWNER_USER_ID;

  beforeEach(() => {
    vi.clearAllMocks();
    mockCookiesStore.clear();
    process.env.OWNER_USER_ID = OWNER_ID;
  });

  afterEach(() => {
    process.env.OWNER_USER_ID = prevOwnerEnv;
  });

  it('returns null and inactive when no pt-view-as cookie exists', async () => {
    const session = await getViewAsSession();
    const isActive = await isViewAsActive();

    expect(session).toBeNull();
    expect(isActive).toBe(false);
  });

  it('rejects unsigned plaintext JSON pt-view-as cookies (tamper resistance)', async () => {
    const forgedPayload = {
      owner_id: OWNER_ID,
      target_user_id: TARGET_ID,
      target_handle: 'targetcreator',
      started_at: Date.now(),
      expires_at: Date.now() + 10 * 60 * 1000,
    };

    mockCookiesStore.set('pt-view-as', { value: JSON.stringify(forgedPayload) });

    expect(await getViewAsSession()).toBeNull();
    expect(await isViewAsActive()).toBe(false);
  });

  it('returns null and inactive when sealed pt-view-as cookie has expired', async () => {
    const expiredPayload = {
      owner_id: OWNER_ID,
      target_user_id: TARGET_ID,
      target_handle: 'targetcreator',
      started_at: Date.now() - 30 * 60 * 1000,
      expires_at: Date.now() - 5 * 60 * 1000,
    };

    mockCookiesStore.set('pt-view-as', { value: sealViewAsSession(expiredPayload) });

    expect(await getViewAsSession()).toBeNull();
    expect(await isViewAsActive()).toBe(false);
  });

  it('detects active unexpired sealed View-As session correctly', async () => {
    const activePayload = {
      owner_id: OWNER_ID,
      target_user_id: TARGET_ID,
      target_handle: 'targetcreator',
      started_at: Date.now(),
      expires_at: Date.now() + 10 * 60 * 1000,
    };

    mockCookiesStore.set('pt-view-as', { value: sealViewAsSession(activePayload) });

    const session = await getViewAsSession();
    const isActive = await isViewAsActive();

    expect(session).not.toBeNull();
    expect(session?.target_handle).toBe('targetcreator');
    expect(isActive).toBe(true);
  });

  it('allows actions to proceed when View-As is NOT active', async () => {
    await expect(assertNotViewAsReadOnly()).resolves.not.toThrow();
  });

  it('blocks mutations with read-only error when sealed View-As IS active', async () => {
    const activePayload = {
      owner_id: OWNER_ID,
      target_user_id: TARGET_ID,
      target_handle: 'targetcreator',
      started_at: Date.now(),
      expires_at: Date.now() + 10 * 60 * 1000,
    };

    mockCookiesStore.set('pt-view-as', { value: sealViewAsSession(activePayload) });

    await expect(assertNotViewAsReadOnly()).rejects.toThrow(
      /Action blocked: Read-only View-As session is active/
    );
  });
});
