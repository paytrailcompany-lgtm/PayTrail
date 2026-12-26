import { describe, it, expect } from 'vitest';
import {
  MOBILE_APP_SCHEME,
  MOBILE_OAUTH_CALLBACK_URL,
  parseMobileOAuthDeepLink,
} from './deep-link';

describe('Mobile App OAuth Deep-Link Validator', () => {
  it('uses the PayTrail Android package scheme', () => {
    expect(MOBILE_APP_SCHEME).toBe('online.paytrail.app');
    expect(MOBILE_OAUTH_CALLBACK_URL).toBe('online.paytrail.app://auth/callback');
  });

  it('extracts a valid PKCE authorization code and ignores extra params', () => {
    expect(
      parseMobileOAuthDeepLink('online.paytrail.app://auth/callback?code=pkce_123&extra=ignored')
    ).toEqual({ kind: 'code', code: 'pkce_123' });
  });

  it('normalizes trailing slash on /callback/', () => {
    expect(
      parseMobileOAuthDeepLink('online.paytrail.app://auth/callback/?code=pkce_456')
    ).toEqual({ kind: 'code', code: 'pkce_456' });
  });

  it('returns user-friendly messages for OAuth errors without leaking raw text', () => {
    expect(
      parseMobileOAuthDeepLink('online.paytrail.app://auth/callback?error=access_denied')
    ).toEqual({ kind: 'error', error: 'Google sign-in was cancelled.' });

    expect(
      parseMobileOAuthDeepLink('online.paytrail.app://auth/callback?error=internal_secret_err')
    ).toEqual({
      kind: 'error',
      error: 'Google sign-in could not be completed. Please try again.',
    });
  });

  it('returns error when callback lacks both code and error', () => {
    expect(parseMobileOAuthDeepLink('online.paytrail.app://auth/callback')).toEqual({
      kind: 'error',
      error: 'Invalid sign-in callback received. Please try again.',
    });
  });

  it('rejects untrusted schemes, hosts, paths, and malformed URLs', () => {
    expect(parseMobileOAuthDeepLink('https://evil.com/auth/callback?code=abc')).toBeNull();
    expect(parseMobileOAuthDeepLink('online.paytrail.app://other/callback?code=abc')).toBeNull();
    expect(parseMobileOAuthDeepLink('online.paytrail.app://auth/settings?code=abc')).toBeNull();
    expect(parseMobileOAuthDeepLink('javascript:alert(1)')).toBeNull();
    expect(parseMobileOAuthDeepLink('not a url')).toBeNull();
    expect(parseMobileOAuthDeepLink(null)).toBeNull();
  });
});
