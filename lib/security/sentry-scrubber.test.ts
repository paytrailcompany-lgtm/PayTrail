import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  scrubSentryBreadcrumb,
  scrubSentryEvent,
  scrubSentrySpan,
  type SentryStreamedSpan,
} from './sentry-scrubber';
import type { Breadcrumb, ErrorEvent } from '@sentry/nextjs';

describe('Sentry Scrubber & Next.js 16 Integration', () => {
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

  it('redacts query tokens, payment/webhook headers, and provider secrets across events, breadcrumbs, and spans', () => {
    const fakeRazorpay = ['rzp', 'live', 'abc12345678'].join('_');
    const fakeSupabaseSecret = ['sb', 'secret', 'testtoken123456'].join('_');
    const fakeGeminiKey = 'AIza' + 'Sy' + '1'.repeat(25);

    const rawEvent: ErrorEvent = {
      type: undefined,
      message: `Failed Razorpay webhook ${fakeRazorpay} and Supabase ${fakeSupabaseSecret}`,
      request: {
        url: `https://paytrail.in/auth/callback?code=oauth_code_123&key=${fakeGeminiKey}&view=ok`,
        query_string: 'token=secret_portal_tok&page=2',
        headers: {
          'x-razorpay-signature': 'sig_deadbeef1234',
          'x-hub-signature-256': 'sha256=abcdef',
          'x-goog-api-key': fakeGeminiKey,
          'content-type': 'application/json',
        },
        data: {
          cvv: '999',
          gstin: '27ABCDE1234F1Z5',
        },
      },
      tags: {
        secret: 'do-not-leak',
      },
    };

    const scrubbed = scrubSentryEvent(rawEvent);
    expect(scrubbed?.message).not.toContain(fakeRazorpay);
    expect(scrubbed?.message).not.toContain(fakeSupabaseSecret);
    expect(scrubbed?.request?.url).toContain('code=%5BREDACTED%5D');
    expect(scrubbed?.request?.url).toContain('key=%5BREDACTED%5D');
    expect(scrubbed?.request?.url).toContain('view=ok');
    expect(scrubbed?.request?.query_string).toContain('token=%5BREDACTED%5D');
    expect(scrubbed?.request?.headers?.['x-razorpay-signature']).toBe('[REDACTED_HEADER]');
    expect(scrubbed?.request?.headers?.['x-hub-signature-256']).toBe('[REDACTED_HEADER]');
    expect(scrubbed?.request?.headers?.['x-goog-api-key']).toBe('[REDACTED_HEADER]');
    expect((scrubbed?.request?.data as Record<string, string>)?.cvv).toBe('[REDACTED_SECRET]');
    expect(scrubbed?.tags?.secret).toBe('[REDACTED_SECRET]');

    const crumb: Breadcrumb = {
      category: 'fetch',
      data: { url: `https://generativelanguage.googleapis.com/v1?key=${fakeGeminiKey}` },
    };
    const scrubbedCrumb = scrubSentryBreadcrumb(crumb);
    expect((scrubbedCrumb?.data as Record<string, string>)?.url).not.toContain('AIza' + 'Sy');

    const span = {
      trace_id: 't1',
      span_id: 's1',
      name: 'GET https://paytrail.in/portal/tok123?token=secret_portal_tok',
      start_timestamp: 1,
      status: 'ok',
      is_segment: true,
      attributes: {
        'url.full': 'https://paytrail.in/portal/tok123?token=secret_portal_tok',
        secret: 'hidden',
      },
    } as unknown as SentryStreamedSpan;
    const scrubbedSpan = scrubSentrySpan(span);
    expect(scrubbedSpan.name).toContain('token=%5BREDACTED%5D');
    expect(scrubbedSpan.attributes['url.full']).toContain('token=%5BREDACTED%5D');
    expect(scrubbedSpan.attributes.secret).toBe('[REDACTED_SECRET]');
  });

  it('drops expected Next.js control-flow errors (NEXT_REDIRECT / NEXT_NOT_FOUND)', () => {
    expect(
      scrubSentryEvent({
        type: undefined,
        exception: { values: [{ type: 'Error', value: 'NEXT_REDIRECT' }] },
      })
    ).toBeNull();
    expect(
      scrubSentryEvent({
        type: undefined,
        message: 'NEXT_NOT_FOUND',
      })
    ).toBeNull();
  });

  it('enforces strict DSN separation and dataCollection privacy across Next.js 16 configs', () => {
    const root = process.cwd();
    const clientCfg = fs.readFileSync(path.join(root, 'instrumentation-client.ts'), 'utf8');
    const serverCfg = fs.readFileSync(path.join(root, 'sentry.server.config.ts'), 'utf8');
    const edgeCfg = fs.readFileSync(path.join(root, 'sentry.edge.config.ts'), 'utf8');
    const instr = fs.readFileSync(path.join(root, 'instrumentation.ts'), 'utf8');

    expect(fs.existsSync(path.join(root, 'sentry.client.config.ts'))).toBe(false);
    expect(clientCfg).toContain('NEXT_PUBLIC_SENTRY_DSN');
    expect(clientCfg).not.toContain('process.env.SENTRY_DSN');
    expect(clientCfg).toContain('SENTRY_SAFE_DATA_COLLECTION');
    expect(clientCfg).toContain('onRouterTransitionStart');

    expect(serverCfg).toContain('process.env.SENTRY_DSN');
    expect(serverCfg).not.toContain('NEXT_PUBLIC_SENTRY_DSN');
    expect(serverCfg).toContain('SENTRY_SAFE_DATA_COLLECTION');

    expect(edgeCfg).toContain('process.env.SENTRY_DSN');
    expect(edgeCfg).not.toContain('NEXT_PUBLIC_SENTRY_DSN');
    expect(edgeCfg).toContain('SENTRY_SAFE_DATA_COLLECTION');

    expect(instr).toContain('validateServerEnvOnStartup');
    expect(instr).toContain('Sentry.captureRequestError');
    expect(instr).toContain('sentry.server.config');
    expect(instr).toContain('sentry.edge.config');
  });

  it('redacts client IP headers and converts extra.ip into pseudonymous hash', () => {
    const rawIp = '198.51.100.42';
    const rawEvent: ErrorEvent = {
      type: undefined,
      request: {
        headers: {
          'x-forwarded-for': `${rawIp}, 10.0.0.1`,
          'x-real-ip': rawIp,
          'cf-connecting-ip': rawIp,
          host: 'paytrail.online',
        },
      },
      extra: {
        ip: rawIp,
        client_ip: rawIp,
        source: 'firewall_probe',
      },
    };

    const scrubbed = scrubSentryEvent(rawEvent);
    expect(scrubbed?.request?.headers?.['x-forwarded-for']).toBe('[REDACTED_HEADER]');
    expect(scrubbed?.request?.headers?.['x-real-ip']).toBe('[REDACTED_HEADER]');
    expect(scrubbed?.request?.headers?.['cf-connecting-ip']).toBe('[REDACTED_HEADER]');
    expect(scrubbed?.request?.headers?.host).toBe('paytrail.online');

    const extra = scrubbed?.extra as Record<string, unknown>;
    expect(extra.ip).toBeUndefined();
    expect(extra.client_ip).toBeUndefined();
    expect(extra.ip_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(extra.ip_hash).not.toContain(rawIp);
    expect(extra.client_ip_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(extra.source).toBe('firewall_probe');
  });
});
