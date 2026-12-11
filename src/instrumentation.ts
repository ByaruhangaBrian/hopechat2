// Server-side error monitoring (Node + Edge). No-op without a DSN.
import * as Sentry from "@sentry/nextjs";
import { DATA_COLLECTION, IGNORED_ERRORS, SENTRY_DSN, SENTRY_RELEASE, monitoringEnvironment } from "@/lib/monitoring";

export function register() {
  if (!SENTRY_DSN) return;
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: monitoringEnvironment(),
    release: SENTRY_RELEASE,
    dataCollection: { ...DATA_COLLECTION, httpBodies: [] },
    tracesSampleRate: 0.05,
    ignoreErrors: IGNORED_ERRORS,
  });
}

// Errors thrown while rendering, in route handlers, server actions and the proxy.
export const onRequestError = Sentry.captureRequestError;
