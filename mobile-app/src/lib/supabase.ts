import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';
import type { Database } from '@/lib/types/database';
import { getMobileEnv } from './env';

/**
 * Persists Supabase PKCE verifiers and session tokens in Android SharedPreferences
 * when running inside Capacitor, with a localStorage fallback for desktop browser preview.
 */
const capacitorStorage: SupportedStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Capacitor.isNativePlatform()) {
      const { value } = await Preferences.get({ key });
      return value;
    }
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await Preferences.set({ key, value });
      return;
    }
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota errors in preview
    }
  },
  async removeItem(key: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await Preferences.remove({ key });
      return;
    }
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage errors in preview
    }
  },
};

let cachedClient: SupabaseClient<Database> | null = null;

export function getSupabaseClient(): SupabaseClient<Database> | null {
  const env = getMobileEnv();
  if (!env.isConfigured) return null;

  if (!cachedClient) {
    cachedClient = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        storage: capacitorStorage,
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        // Handled explicitly via Capacitor `appUrlOpen` deep-link listener
        detectSessionInUrl: false,
      },
    });
  }

  return cachedClient;
}
