export const MOBILE_APP_SCHEME = 'online.paytrail.app';
export const MOBILE_OAUTH_CALLBACK_URL = `${MOBILE_APP_SCHEME}://auth/callback`;

export type OAuthCallbackResult =
  | { readonly kind: 'code'; readonly code: string }
  | { readonly kind: 'error'; readonly error: string };

/**
 * Strictly validates an incoming custom-scheme OAuth deep link.
 * Only accepts `online.paytrail.app://auth/callback` with either a PKCE `code`
 * or an OAuth `error`. Rejects all other schemes, hosts, paths, and malformed inputs.
 */
export function parseMobileOAuthDeepLink(
  rawUrl: string | null | undefined
): OAuthCallbackResult | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== `${MOBILE_APP_SCHEME}:`) return null;
  if (parsed.hostname.toLowerCase() !== 'auth') return null;
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  if (cleanPath !== '/callback') return null;

  const rawError = parsed.searchParams.get('error')?.trim();
  if (rawError) {
    if (rawError === 'access_denied') {
      return { kind: 'error', error: 'Google sign-in was cancelled.' };
    }
    return { kind: 'error', error: 'Google sign-in could not be completed. Please try again.' };
  }

  const code = parsed.searchParams.get('code')?.trim();
  if (!code) {
    return { kind: 'error', error: 'Invalid sign-in callback received. Please try again.' };
  }

  return { kind: 'code', code };
}
