import * as Sentry from '@sentry/nextjs';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    try {
      const { validateServerEnvOnStartup } = await import('@/lib/env');
      validateServerEnvOnStartup();
    } catch (err) {
      console.error('[PayTrail Startup Notice]', (err as Error).message);
    }
    await import('./sentry.server.config');
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config');
  }
}

export const onRequestError = Sentry.captureRequestError;
