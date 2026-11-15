import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSafeActionError, generateIncidentRef } from './safe-errors';
import { logger } from '@/lib/logger';
import * as Sentry from '@sentry/nextjs';

vi.mock('@/lib/logger', () => ({
  logger: {
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

vi.mock('@sentry/nextjs', () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

describe('Safe Error Utility (safe-errors.ts)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates an opaque, formatted incident reference ID', () => {
    const ref = generateIncidentRef();
    expect(ref).toMatch(/^ref_[0-9a-f]{12}$/);
  });

  it('sanitizes fatal database errors into friendly client messages', () => {
    const dbError = new Error('relation "public.profiles" violates foreign key constraint "deals_user_id_fkey"');
    const result = createSafeActionError('saveDeal', dbError, 'Unable to save deal.');

    expect(result.success).toBe(false);
    expect(result.refId).toMatch(/^ref_[0-9a-f]{12}$/);
    expect(result.error).toContain('Unable to save deal.');
    expect(result.error).toContain(`Reference: ${result.refId}`);

    // Ensure raw SQL table names and constraint details are NOT exposed in user message
    expect(result.error).not.toContain('foreign key');
    expect(result.error).not.toContain('public.profiles');
    expect(result.error).not.toContain('deals_user_id_fkey');

    // Ensure server-side logger received full context
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('[saveDeal]'),
      dbError,
      expect.objectContaining({ refId: result.refId, action: 'saveDeal' })
    );

    // Ensure Sentry captured exception with tag
    expect(Sentry.captureException).toHaveBeenCalledWith(
      dbError,
      expect.objectContaining({
        tags: { refId: result.refId, actionName: 'saveDeal' },
      })
    );
  });

  it('handles non-Error objects safely', () => {
    const stringError = 'Postgres connection pool exhausted';
    const result = createSafeActionError('connectPool', stringError, 'Service temporarily busy.');

    expect(result.success).toBe(false);
    expect(result.refId).toBeDefined();
    expect(result.error).toContain('Service temporarily busy.');
    expect(result.error).not.toContain('Postgres connection pool');

    expect(logger.error).toHaveBeenCalled();
    expect(Sentry.captureMessage).toHaveBeenCalled();
  });

  it('guarantees zero stack trace, SQL query, or file path leakage across database error shapes', () => {
    const complexDbError = {
      message: 'syntax error at or near "SELECT" at /var/app/db/query.ts:42',
      code: '42601',
      details: 'Key (deal_id)=(d5e9b8a0-1234-5678-90ab-cdef12345678) already exists in table "deals"',
      hint: 'Check table public.deals schema definition',
    };

    const result = createSafeActionError('queryDeals', complexDbError, 'Unable to load deal data.');

    expect(result.success).toBe(false);
    expect(result.refId).toMatch(/^ref_[0-9a-f]{12}$/);
    expect(result.error).toBe(`Unable to load deal data. (Reference: ${result.refId})`);

    // Verify all leaked internal strings are absent from user-facing output
    expect(result.error).not.toContain('syntax error');
    expect(result.error).not.toContain('SELECT');
    expect(result.error).not.toContain('/var/app/db');
    expect(result.error).not.toContain('42601');
    expect(result.error).not.toContain('d5e9b8a0');
    expect(result.error).not.toContain('public.deals');
  });
});
