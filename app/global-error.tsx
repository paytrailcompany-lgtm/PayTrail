'use client';

import * as React from 'react';
import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import { ErrorStateView } from '@/components/errors/error-state-view';
import './globals.css';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0B0B0B] text-foreground flex flex-col justify-center">
        <ErrorStateView
          type="500"
          digest={error.digest}
          onRetry={reset}
        />
      </body>
    </html>
  );
}
