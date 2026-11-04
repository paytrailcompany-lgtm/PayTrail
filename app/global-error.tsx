'use client';

import * as React from 'react';
import { ErrorStateView } from '@/components/errors/error-state-view';
import './globals.css';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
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
