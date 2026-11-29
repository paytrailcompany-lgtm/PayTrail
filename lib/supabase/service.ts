import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/types/database';

let serviceClientInstance: SupabaseClient<Database> | null = null;

/**
 * Creates or returns a singleton privileged Supabase client powered by the service-role secret.
 * Protected by the 'server-only' package import to prevent accidental inclusion in client bundles.
 */
export function createServiceClient(): SupabaseClient<Database> {
  if (serviceClientInstance) {
    return serviceClientInstance;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceRoleKey || serviceRoleKey.includes('placeholder')) {
    throw new Error(
      '[PayTrail Security Guard] SUPABASE_SERVICE_ROLE_KEY is not configured or contains placeholder text. Privileged service-role execution blocked.'
    );
  }

  if (anonKey && serviceRoleKey === anonKey) {
    console.error(
      '[PayTrail Security Guard CRITICAL] SUPABASE_SERVICE_ROLE_KEY is set to the same value as NEXT_PUBLIC_SUPABASE_ANON_KEY! Privileged operations requiring service_role will be denied by RLS.'
    );
  }

  serviceClientInstance = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return serviceClientInstance;
}

