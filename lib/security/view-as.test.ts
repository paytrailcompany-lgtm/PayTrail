import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isViewAsActive, assertNotViewAsReadOnly, getViewAsSession } from './view-as';

const mockCookiesStore: Map<string, { value: string }> = new Map();

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => mockCookiesStore.get(name),
  })),
}));

describe('View-As Read-Only Isolation Guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookiesStore.clear();
  });

  it('returns null and inactive when no pt-view-as cookie exists', async () => {
    const session = await getViewAsSession();
    const isActive = await isViewAsActive();

    expect(session).toBeNull();
    expect(isActive).toBe(false);
  });

  it('returns null and inactive when pt-view-as cookie has expired', async () => {
    const expiredPayload = {
      owner_id: '11111111-1111-4111-8111-111111111111',
      target_user_id: '22222222-2222-4222-8222-222222222222',
      target_handle: 'targetcreator',
      started_at: Date.now() - 30 * 60 * 1000,
      expires_at: Date.now() - 5 * 60 * 1000, // expired 5 mins ago
    };

    mockCookiesStore.set('pt-view-as', { value: JSON.stringify(expiredPayload) });

    const session = await getViewAsSession();
    const isActive = await isViewAsActive();

    expect(session).toBeNull();
    expect(isActive).toBe(false);
  });

  it('detects active unexpired View-As session correctly', async () => {
    const activePayload = {
      owner_id: '11111111-1111-4111-8111-111111111111',
      target_user_id: '22222222-2222-4222-8222-222222222222',
      target_handle: 'targetcreator',
      started_at: Date.now(),
      expires_at: Date.now() + 10 * 60 * 1000, // 10 mins remaining
    };

    mockCookiesStore.set('pt-view-as', { value: JSON.stringify(activePayload) });

    const session = await getViewAsSession();
    const isActive = await isViewAsActive();

    expect(session).not.toBeNull();
    expect(session?.target_handle).toBe('targetcreator');
    expect(isActive).toBe(true);
  });

  it('allows actions to proceed when View-As is NOT active', async () => {
    await expect(assertNotViewAsReadOnly()).resolves.not.toThrow();
  });

  it('blocks mutations with read-only error when View-As IS active', async () => {
    const activePayload = {
      owner_id: '11111111-1111-4111-8111-111111111111',
      target_user_id: '22222222-2222-4222-8222-222222222222',
      target_handle: 'targetcreator',
      started_at: Date.now(),
      expires_at: Date.now() + 10 * 60 * 1000,
    };

    mockCookiesStore.set('pt-view-as', { value: JSON.stringify(activePayload) });

    await expect(assertNotViewAsReadOnly()).rejects.toThrow(
      /Action blocked: Read-only View-As session is active/
    );
  });
});
