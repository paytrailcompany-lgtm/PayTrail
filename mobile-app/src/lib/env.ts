export const DEFAULT_GOOGLE_WEB_CLIENT_ID =
  '27215542766-rusgqqvvugg7an9jb2k9jc20o1e60c1d.apps.googleusercontent.com';

export interface MobileEnv {
  readonly isConfigured: boolean;
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
  readonly apiBaseUrl: string;
  readonly googleWebClientId: string;
}

function isPlaceholder(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return (
    !lower ||
    lower.includes('placeholder') ||
    lower.includes('your-project-ref') ||
    lower.includes('your_supabase')
  );
}

function isValidHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getMobileEnv(): MobileEnv {
  const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const rawApiBase = (import.meta.env.VITE_API_BASE_URL ?? 'https://www.paytrail.online')
    .trim()
    .replace(/\/+$/, '');

  const rawGoogleClientId = (
    import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID ?? DEFAULT_GOOGLE_WEB_CLIENT_ID
  ).trim();

  const isConfigured =
    isValidHttpsUrl(rawUrl) && !isPlaceholder(rawUrl) && !isPlaceholder(rawAnonKey);

  return {
    isConfigured,
    supabaseUrl: rawUrl,
    supabaseAnonKey: rawAnonKey,
    apiBaseUrl: isValidHttpsUrl(rawApiBase) ? rawApiBase : 'https://www.paytrail.online',
    googleWebClientId: rawGoogleClientId || DEFAULT_GOOGLE_WEB_CLIENT_ID,
  };
}
