import * as React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@mobile/auth/auth-context';
import { BrandLogo } from '@mobile/components/brand-logo';

function GoogleMark() {
  return (
    <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
  );
}

export function LoginPage() {
  const { signInWithEmail, signInWithGoogle, authError, clearAuthError } = useAuth();
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const visibleError = error || authError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearAuthError();
    if (!email.trim() || !password) {
      setError('Enter both your email and password.');
      return;
    }
    setSubmitting(true);
    const res = await signInWithEmail(email, password);
    if (res.error) {
      setError(res.error);
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    clearAuthError();
    setGoogleLoading(true);
    const res = await signInWithGoogle();
    if (res.error) {
      setError(res.error);
    }
    setGoogleLoading(false);
  };

  return (
    <div className="relative min-h-dvh overflow-hidden flex flex-col justify-between bg-background text-foreground px-5 py-8 pt-safe pb-safe">
      <div className="pt-auth-aura" aria-hidden="true" />
      <div className="relative z-10 w-full max-w-md mx-auto flex-1 flex flex-col justify-center gap-6">
        <div className="flex flex-col items-center text-center gap-3 pt-scale-in">
          <BrandLogo size="lg" />
          <div className="space-y-1 pt-fade-up pt-s1">
            <h1 className="font-display text-2xl font-bold tracking-tight">Welcome back</h1>
            <p className="text-sm text-muted-foreground">
              Track brand deals, milestones, and GST invoices.
            </p>
          </div>
        </div>

        <Card variant="neo" className="p-5 gap-4 pt-fade-up pt-s2">
          {visibleError && (
            <div
              role="alert"
              className="pt-shake flex items-start gap-2.5 p-3 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium"
            >
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{visibleError}</span>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="pt-press w-full text-sm font-semibold"
            onClick={handleGoogle}
            disabled={googleLoading || submitting}
          >
            {googleLoading ? <Loader2 className="size-4 animate-spin" /> : <GoogleMark />}
            <span>Continue with Google</span>
          </Button>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" />
            <span>or</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="text-xs font-semibold text-foreground">
                Email
              </label>
              <div className="relative">
                <Mail className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="text-xs font-semibold text-foreground">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-brand-dark dark:text-brand hover:underline"
                >
                  Forgot?
                </Link>
              </div>
              <div className="relative">
                <Lock className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 pr-11"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 size-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="brand"
              size="lg"
              className="pt-press w-full"
              disabled={submitting || googleLoading}
            >
              {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
              <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
            </Button>
          </form>
        </Card>

        <p className="text-center text-sm text-muted-foreground pt-fade-up pt-s3">
          New to PayTrail?{' '}
          <Link to="/signup" className="font-semibold text-brand-dark dark:text-brand hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
