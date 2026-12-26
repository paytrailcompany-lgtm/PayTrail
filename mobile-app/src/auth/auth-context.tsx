import * as React from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import type { Database } from '@/lib/types/database';
import { getSupabaseClient } from '@mobile/lib/supabase';
import { MOBILE_OAUTH_CALLBACK_URL, parseMobileOAuthDeepLink } from '@mobile/lib/deep-link';

export type CreatorProfile = Database['public']['Tables']['profiles']['Row'];

interface AuthActionResult {
  error: string | null;
  notice?: string | null;
}

interface AuthContextValue {
  configMissing: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: CreatorProfile | null;
  authError: string | null;
  clearAuthError: () => void;
  refreshProfile: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithEmail: (params: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  resetPassword: (email: string) => Promise<AuthActionResult>;
  handleOAuthDeepLink: (rawUrl: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabase = React.useMemo(() => getSupabaseClient(), []);
  const configMissing = !supabase;

  const [loading, setLoading] = React.useState(!configMissing);
  const [session, setSession] = React.useState<Session | null>(null);
  const [profile, setProfile] = React.useState<CreatorProfile | null>(null);
  const [authError, setAuthError] = React.useState<string | null>(null);

  const loadProfile = React.useCallback(
    async (userId: string) => {
      if (!supabase) return;
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        if (!error) {
          setProfile(data ?? null);
        }
      } catch {
        setProfile(null);
      }
    },
    [supabase]
  );

  React.useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    const bootstrap = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!active) return;
        if (error) {
          setAuthError('Unable to restore your session. Please sign in again.');
          setSession(null);
          setProfile(null);
        } else {
          setSession(data.session ?? null);
          if (data.session?.user?.id) {
            await loadProfile(data.session.user.id);
          }
        }
      } catch {
        if (active) setSession(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    void bootstrap();

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (nextSession?.user?.id) {
        void loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [supabase, loadProfile]);

  const refreshProfile = React.useCallback(async () => {
    if (session?.user?.id) {
      await loadProfile(session.user.id);
    }
  }, [loadProfile, session?.user?.id]);

  const signInWithEmail = React.useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) return { error: 'App is missing Supabase configuration.' };
      setAuthError(null);
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        return { error: error.message || 'Invalid email or password.' };
      }
      return { error: null };
    },
    [supabase]
  );

  const signUpWithEmail = React.useCallback(
    async ({
      fullName,
      email,
      password,
    }: {
      fullName: string;
      email: string;
      password: string;
    }): Promise<AuthActionResult> => {
      if (!supabase) return { error: 'App is missing Supabase configuration.' };
      setAuthError(null);
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });
      if (error) {
        return { error: error.message || 'Could not create your account.' };
      }
      if (!data.session) {
        return {
          error: null,
          notice: 'Check your email inbox to confirm your account, then sign in.',
        };
      }
      return { error: null };
    },
    [supabase]
  );

  const signInWithGoogle = React.useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) return { error: 'App is missing Supabase configuration.' };
    setAuthError(null);

    if (Capacitor.isNativePlatform()) {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: MOBILE_OAUTH_CALLBACK_URL,
          skipBrowserRedirect: true,
        },
      });
      if (error || !data?.url) {
        return { error: error?.message || 'Unable to start Google Sign-In.' };
      }
      try {
        await Browser.open({ url: data.url });
        return { error: null };
      } catch {
        return { error: 'Could not open the browser for Google Sign-In.' };
      }
    }

    // Browser preview fallback during local `vite dev`
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/#/login`,
      },
    });
    if (error) {
      return { error: error.message || 'Unable to start Google Sign-In.' };
    }
    return { error: null };
  }, [supabase]);

  const resetPassword = React.useCallback(
    async (email: string): Promise<AuthActionResult> => {
      if (!supabase) return { error: 'App is missing Supabase configuration.' };
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) {
        return { error: error.message || 'Could not send reset link.' };
      }
      return {
        error: null,
        notice: 'If an account exists for that email, a password reset link has been sent.',
      };
    },
    [supabase]
  );

  const handleOAuthDeepLink = React.useCallback(
    async (rawUrl: string) => {
      const parsed = parseMobileOAuthDeepLink(rawUrl);
      if (!parsed || !supabase) return;

      // Close the Custom Tab overlay as soon as Android hands control back to PayTrail
      if (Capacitor.isNativePlatform()) {
        await Browser.close().catch(() => {});
      }

      if (parsed.kind === 'error') {
        setAuthError(parsed.error);
        return;
      }

      setLoading(true);
      setAuthError(null);
      try {
        const { error } = await supabase.auth.exchangeCodeForSession(parsed.code);
        if (error) {
          setAuthError('Could not complete Google Sign-In. Please try again.');
        }
      } catch {
        setAuthError('Could not complete Google Sign-In. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [supabase]
  );

  const signOut = React.useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setAuthError(null);
  }, [supabase]);

  const clearAuthError = React.useCallback(() => setAuthError(null), []);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      configMissing,
      loading,
      session,
      user: session?.user ?? null,
      profile,
      authError,
      clearAuthError,
      refreshProfile,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      resetPassword,
      handleOAuthDeepLink,
      signOut,
    }),
    [
      authError,
      clearAuthError,
      configMissing,
      handleOAuthDeepLink,
      loading,
      profile,
      refreshProfile,
      resetPassword,
      session,
      signInWithEmail,
      signInWithGoogle,
      signOut,
      signUpWithEmail,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
