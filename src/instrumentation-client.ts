// Browser error monitoring (runs before the app hydrates). No-op without a DSN.
import * as Sentry from "@sentry/nextjs";
import { DATA_COLLECTION, IGNORED_ERRORS, SENTRY_DSN, SENTRY_RELEASE, monitoringEnvironment } from "@/lib/monitoring";

if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: monitoringEnvironment(window.location.hostname),
    release: SENTRY_RELEASE,
    // Never attach bodies, cookies, headers or query strings: customer chats are private.
    dataCollection: { ...DATA_COLLECTION, httpBodies: [] },
    // Light performance sampling keeps us inside the free tier.
    tracesSampleRate: 0.05,
    ignoreErrors: IGNORED_ERRORS,
    denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-web-extension:\/\//],
    // Console output can contain customer names or message text; keep it out.
    beforeBreadcrumb: (crumb) => (crumb.category === "console" ? null : crumb),
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
