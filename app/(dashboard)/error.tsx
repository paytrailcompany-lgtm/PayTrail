'use client';

import * as React from 'react';
import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import { ErrorStateView, type ErrorType } from '@/components/errors/error-state-view';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);

    if (process.env.NODE_ENV !== 'production') {
      console.error('[PayTrail Dashboard Error]', {
        name: error.name,
        message: error.message,
        digest: error.digest,
      });
    }
  }, [error]);

  let errorType: ErrorType = '500';
  const msg = error?.message?.toLowerCase() || '';

  if (
    (typeof navigator !== 'undefined' && !navigator.onLine) ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('offline')
  ) {
    errorType = 'network';
  } else if (msg.includes('503') || msg.includes('service unavailable') || msg.includes('maintenance')) {
    errorType = '503';
  }

  return (
    <div className="py-8 px-4 w-full flex flex-col items-center justify-center">
      <ErrorStateView
        type={errorType}
        title="Dashboard section temporarily unavailable"
        description="We encountered an issue loading this section of your dashboard. Your account and financial data are safe. Please try refreshing."
        digest={error.digest}
        onRetry={reset}
        showDashboard={false}
      />
    </div>
  );
}
