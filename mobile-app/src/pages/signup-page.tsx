import * as React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, Lock, Mail, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@mobile/auth/auth-context';
import { BrandLogo } from '@mobile/components/brand-logo';

export function SignupPage() {
  const { signUpWithEmail, signInWithGoogle } = useAuth();
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [isAdult, setIsAdult] = React.useState(false);
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const ensureConsent = (): boolean => {
    if (!isAdult) {
      setError('Please confirm that you are 18 years of age or older.');
      return false;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms of Service and Privacy Notice.');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!ensureConsent()) return;
    if (!fullName.trim() || !email.trim() || password.length < 8) {
      setError('Enter your name, a valid email, and a password of at least 8 characters.');
      return;
    }

    setSubmitting(true);
    const res = await signUpWithEmail({ fullName, email, password });
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    } else if (res.notice) {
      setNotice(res.notice);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    if (!ensureConsent()) return;
    setGoogleLoading(true);
    const res = await signInWithGoogle();
    if (res.error) setError(res.error);
    setGoogleLoading(false);
  };

  return (
    <div className="relative min-h-dvh overflow-hidden flex flex-col justify-between bg-background text-foreground px-5 py-8 pt-safe pb-safe">
      <div className="pt-auth-aura" aria-hidden="true" />
      <div className="relative z-10 w-full max-w-md mx-auto flex-1 flex flex-col justify-center gap-5">
        <div className="flex flex-col items-center text-center gap-2.5 pt-scale-in">
          <BrandLogo size="md" />
          <div className="space-y-1 pt-fade-up pt-s1">
            <h1 className="font-display text-2xl font-bold tracking-tight">Create your account</h1>
            <p className="text-sm text-muted-foreground">
              Get paid on time for every brand deal.
            </p>
          </div>
        </div>

        <Card variant="neo" className="p-5 gap-4 pt-fade-up pt-s2">
          {error && (
            <div
              role="alert"
              className="pt-shake flex items-start gap-2.5 p-3 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium"
            >
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice ? (
            <div className="pt-fade-up flex items-start gap-2.5 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm">
              <CheckCircle2 className="size-5 shrink-0 mt-0.5 pt-check-pop" />
              <div className="space-y-2">
                <p className="font-semibold">Verify your email</p>
                <p className="text-xs leading-relaxed opacity-90">{notice}</p>
                <Link to="/login" className="inline-block text-xs font-semibold underline">
                  Back to sign in
                </Link>
              </div>
            </div>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full text-sm font-semibold"
                onClick={handleGoogle}
                disabled={googleLoading || submitting}
              >
                {googleLoading ? <Loader2 className="size-4 animate-spin" /> : null}
                <span>Sign up with Google</span>
              </Button>

              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" />
                <span>or</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="signup-name" className="text-xs font-semibold">
                    Full name
                  </label>
                  <div className="relative">
                    <User className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="signup-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-email" className="text-xs font-semibold">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="signup-email"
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
                  <label htmlFor="signup-password" className="text-xs font-semibold">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="signup-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-9"
                      minLength={8}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2.5 pt-1 text-xs text-muted-foreground">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAdult}
                      onChange={(e) => setIsAdult(e.target.checked)}
                      className="mt-0.5 size-4 accent-[#FF5A1F]"
                    />
                    <span>I confirm that I am 18 years of age or older.</span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 size-4 accent-[#FF5A1F]"
                    />
                    <span>I agree to the PayTrail Terms of Service and Privacy Notice.</span>
                  </label>
                </div>

                <Button
                  type="submit"
                  variant="brand"
                  size="lg"
                  className="pt-press w-full"
                  disabled={submitting || googleLoading}
                >
                  {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
                  <span>{submitting ? 'Creating account…' : 'Create account'}</span>
                </Button>
              </form>
            </>
          )}
        </Card>

        <p className="text-center text-sm text-muted-foreground pt-fade-up pt-s3">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-dark dark:text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
