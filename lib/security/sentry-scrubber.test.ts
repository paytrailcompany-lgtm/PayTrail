import { describe, it, expect } from 'vitest';
import { scrubSentryEvent } from './sentry-scrubber';
import type { ErrorEvent } from '@sentry/nextjs';

describe('Sentry Scrubber', () => {
  it('strips user email and IP while retaining user ID', () => {
    const rawEvent: ErrorEvent = {
      type: undefined,
      user: {
        id: 'usr_123',
        email: 'creator@example.com',
        ip_address: '203.0.113.195',
      },
    };

    const scrubbed = scrubSentryEvent(rawEvent);
    expect(scrubbed?.user).toEqual({ id: 'usr_123' });
    expect(scrubbed?.user?.email).toBeUndefined();
    expect(scrubbed?.user?.ip_address).toBeUndefined();
  });

  it('redacts sensitive headers, auth tokens, and cookies', () => {
    const rawEvent: ErrorEvent = {
      type: undefined,
      request: {
        headers: {
          authorization: 'Bearer secret_supabase_service_role_key_value',
          cookie: 'sb-auth-token=xyz123; user_session=abc456',
          'content-type': 'application/json',
        },
        cookies: {
          sb_token: 'raw_cookie_string',
        },
      },
    };

    const scrubbed = scrubSentryEvent(rawEvent);
    expect(scrubbed?.request?.headers?.authorization).toBe('[REDACTED_HEADER]');
    expect(scrubbed?.request?.headers?.cookie).toBe('[REDACTED_HEADER]');
    expect(scrubbed?.request?.headers?.['content-type']).toBe('application/json');
    expect(scrubbed?.request?.cookies?.session).toBe('[REDACTED_COOKIE]');
  });

  it('redacts PAN, bank account, and secrets in exception messages and breadcrumbs', () => {
    const rawEvent: ErrorEvent = {
      type: undefined,
      message: 'Failed to process PAN ABCDE1234F for bank account 9876543210123',
      exception: {
        values: [
          {
            value: 'DB Error: Failed inserting PAN ABCDE1234F into table',
          },
        ],
      },
      breadcrumbs: [
        {
          message: 'User entered PAN ABCDE1234F in settings form',
          data: {
            bank_account: '12345678901234',
          },
        },
      ],
      extra: {
        pan: 'ABCDE1234F',
      },
    };

    const scrubbed = scrubSentryEvent(rawEvent);
    expect(scrubbed?.message).toContain('ABCDE****F');
    expect(scrubbed?.message).not.toContain('ABCDE1234F');
    expect(scrubbed?.exception?.values?.[0].value).toContain('ABCDE****F');
    expect(scrubbed?.breadcrumbs?.[0].message).toContain('ABCDE****F');
    expect((scrubbed?.breadcrumbs?.[0].data as Record<string, string>)?.bank_account).toContain('••••');
    expect((scrubbed?.extra as Record<string, string>)?.pan).toContain('ABCDE****F');
  });
});
