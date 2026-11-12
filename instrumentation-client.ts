import * as Sentry from '@sentry/nextjs';
import {
  SENTRY_IGNORED_ERRORS,
  SENTRY_SAFE_DATA_COLLECTION,
  scrubSentryBreadcrumb,
  scrubSentryEvent,
  scrubSentrySpan,
} from '@/lib/security/sentry-scrubber';

const clientDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (clientDsn) {
  Sentry.init({
    dsn: clientDsn,
    environment: process.env.NODE_ENV,
    dataCollection: { ...SENTRY_SAFE_DATA_COLLECTION },
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    replaysSessionSampleRate: 0.05,
    replaysOnErrorSampleRate: 1.0,
    integrations: [
      Sentry.replayIntegration({
        maskAllText: true,
        maskAllInputs: true,
        blockAllMedia: true,
      }),
    ],
    ignoreErrors: SENTRY_IGNORED_ERRORS,
    beforeSend(event, hint) {
      return scrubSentryEvent(event, hint);
    },
    beforeBreadcrumb(breadcrumb) {
      return scrubSentryBreadcrumb(breadcrumb);
    },
    beforeSendSpan(span) {
      return scrubSentrySpan(span);
    },
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
