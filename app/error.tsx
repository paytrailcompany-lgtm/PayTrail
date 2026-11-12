'use client';

import * as React from 'react';
import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import { ErrorStateView, type ErrorType } from '@/components/errors/error-state-view';

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);

    if (process.env.NODE_ENV !== 'production') {
      console.error('[PayTrail App Route Error]', {
        name: error.name,
        message: error.message,
        digest: error.digest,
      });
    }
  }, [error]);

  // Derive appropriate error state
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
    <ErrorStateView
      type={errorType}
      digest={error.digest}
      onRetry={reset}
    />
  );
}
