'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { Loader2 } from 'lucide-react';

interface GoogleSignInButtonProps {
  mode?: 'signin' | 'signup';
  label?: string;
  onBeforeSignIn?: () => boolean | Promise<boolean>;
  className?: string;
}

export async function startGoogleOAuth() {
  const supabase = createClient();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback`,
    },
  });
}

export function GoogleSignInButton({
  mode = 'signin',
  label,
  onBeforeSignIn,
  className,
}: GoogleSignInButtonProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    try {
      if (onBeforeSignIn) {
        const canProceed = await onBeforeSignIn();
        if (!canProceed) return;
      }
      setLoading(true);
      setError(null);
      const { error: signInError } = await startGoogleOAuth();

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
      }
    } catch {
      setError('Failed to initialize Google authentication. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="w-full space-y-2">
      <Button
        type="button"
        variant="outline"
        className={
          className ||
          'w-full h-12 font-medium text-sm rounded-xl border border-[#E5E2DC] dark:border-[#262626] bg-white dark:bg-[#1A1A1A] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-2xs transition-all hover:border-zinc-300 dark:hover:border-zinc-700 active:scale-[0.99] cursor-pointer'
        }
        onClick={handleGoogleSignIn}
        disabled={loading}
      >
        {loading ? (
          <Loader2 className="mr-2.5 size-4 animate-spin text-zinc-500 dark:text-zinc-400" />
        ) : (
          <svg className="mr-2.5 size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
        <span>{label || (mode === 'signup' ? 'Sign up with Google' : 'Continue with Google')}</span>
      </Button>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 text-center" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
