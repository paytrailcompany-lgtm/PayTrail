import * as Sentry from '@sentry/nextjs';
import {
  SENTRY_IGNORED_ERRORS,
  SENTRY_SAFE_DATA_COLLECTION,
  scrubSentryBreadcrumb,
  scrubSentryEvent,
  scrubSentrySpan,
} from '@/lib/security/sentry-scrubber';

const serverDsn = process.env.SENTRY_DSN;

if (serverDsn) {
  Sentry.init({
    dsn: serverDsn,
    environment: process.env.NODE_ENV,
    dataCollection: { ...SENTRY_SAFE_DATA_COLLECTION },
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.2 : 1.0,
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
