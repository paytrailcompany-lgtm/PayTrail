'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { Loader2 } from 'lucide-react';

interface GoogleSignInButtonProps {
  mode?: 'signin' | 'signup';
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: 'standard' | 'icon';
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              logo_alignment?: 'left' | 'center';
              width?: number | string;
            }
          ) => void;
          prompt: (momentListener?: (notification: unknown) => void) => void;
        };
      };
    };
  }
}

export function GoogleSignInButton({ mode = 'signin' }: GoogleSignInButtonProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [gisReady, setGisReady] = React.useState(false);
  const buttonRef = React.useRef<HTMLDivElement>(null);

  const clientId =
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    '27215542766-rusgqqvvugg7an9jb2k9jc20o1e60c1d.apps.googleusercontent.com';

  // Handle ID Token response from Google Identity Services
  const handleCredentialResponse = React.useCallback(async (response: { credential?: string }) => {
    if (!response.credential) {
      setError('No credential received from Google. Please try again.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: response.credential,
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }

      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('onboarding_completed')
          .eq('id', data.user.id)
          .single();

        if (!profile || !profile.onboarding_completed) {
          window.location.href = '/onboarding';
          return;
        }
      }

      window.location.href = '/dashboard';
    } catch {
      setError('Failed to authenticate with Google. Please try again.');
      setLoading(false);
    }
  }, []);

  // Fallback OAuth redirect flow
  const handleFallbackGoogleSignIn = async () => {
    try {
      setLoading(true);
      setError(null);
      const supabase = createClient();
      const origin = window.location.origin;

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${origin}/auth/callback`,
        },
      });

      if (oauthError) {
        setError(oauthError.message);
        setLoading(false);
      }
    } catch {
      setError('Failed to initialize Google authentication. Please try again.');
      setLoading(false);
    }
  };

  // Load and initialize Google Identity Services
  React.useEffect(() => {
    if (typeof window === 'undefined' || !clientId) return;

    const initGis = () => {
      if (!window.google?.accounts?.id || !buttonRef.current) return;

      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleCredentialResponse,
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        const width = buttonRef.current.parentElement?.clientWidth
          ? Math.min(Math.max(buttonRef.current.parentElement.clientWidth, 240), 400)
          : 384;

        window.google.accounts.id.renderButton(buttonRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width,
        });

        setGisReady(true);

        // Also display One Tap prompt if supported by browser
        window.google.accounts.id.prompt();
      } catch {
        // Fallback to custom button if GIS initialization fails
        setGisReady(false);
      }
    };

    if (window.google?.accounts?.id) {
      initGis();
      return;
    }

    const existingScript = document.getElementById('google-gsi-client');
    if (!existingScript) {
      const script = document.createElement('script');
      script.id = 'google-gsi-client';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        initGis();
      };
      script.onerror = () => {
        setGisReady(false);
      };
      document.body.appendChild(script);
    } else {
      existingScript.addEventListener('load', initGis);
      return () => {
        existingScript.removeEventListener('load', initGis);
      };
    }
  }, [clientId, handleCredentialResponse, mode]);

  return (
    <div className="w-full space-y-2">
      {/* Container where Google's native button is rendered */}
      <div
        ref={buttonRef}
        className={`w-full flex justify-center ${gisReady ? 'block' : 'hidden'}`}
        aria-label="Google Sign-In"
      />

      {/* Fallback button when GIS is loading, blocked, or unavailable */}
      {!gisReady && (
        <Button
          type="button"
          variant="outline"
          className="w-full h-10 font-normal border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors"
          onClick={handleFallbackGoogleSignIn}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-zinc-500" />
          ) : (
            <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                fill="#EA4335"
              />
            </svg>
          )}
          <span>{mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}</span>
        </Button>
      )}

      {loading && gisReady && (
        <div className="flex items-center justify-center py-2 text-xs text-muted-foreground gap-2">
          <Loader2 className="size-3.5 animate-spin text-[#FF5A1F]" />
          <span>Signing in with Google...</span>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 text-center" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
