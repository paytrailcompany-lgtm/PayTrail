import * as React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@mobile/auth/auth-context';
import { BrandLogo } from '@mobile/components/brand-logo';

export function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    const res = await resetPassword(email);
    setSubmitting(false);
    if (res.error) setError(res.error);
    if (res.notice) setNotice(res.notice);
  };

  return (
    <div className="relative min-h-dvh overflow-hidden flex flex-col justify-center bg-background text-foreground px-5 py-8 pt-safe pb-safe">
      <div className="pt-auth-aura" aria-hidden="true" />
      <div className="relative z-10 w-full max-w-md mx-auto space-y-5">
        <div className="flex flex-col items-center text-center gap-2.5 pt-scale-in">
          <BrandLogo size="md" />
          <h1 className="font-display text-2xl font-bold tracking-tight">Reset password</h1>
          <p className="text-sm text-muted-foreground">
            We will email you a secure link to reset your password.
          </p>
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
            <div className="pt-fade-up flex items-start gap-2.5 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs leading-relaxed">
              <CheckCircle2 className="size-4 shrink-0 mt-0.5 pt-check-pop" />
              <span>{notice}</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <label htmlFor="reset-email" className="text-xs font-semibold">
                  Email
                </label>
                <div className="relative">
                  <Mail className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="reset-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>
              <Button type="submit" variant="brand" size="lg" className="w-full" disabled={submitting}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
                <span>Send reset link</span>
              </Button>
            </form>
          )}
        </Card>

        <div className="text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            <span>Back to sign in</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
