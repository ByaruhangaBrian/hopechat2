// Shared Sentry settings for the browser, Node and Edge runtimes.
//
// Monitoring is OFF unless a DSN is configured, so local development, CI
// and forks never send anything:
//   NEXT_PUBLIC_SENTRY_DSN  browser + server (public by design, it only allows sending events)
//   SENTRY_DSN              optional server-only override
//   SENTRY_ENVIRONMENT      optional override for the environment name

export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN || "";

/** "production" for app.hopechat.net, "staging" for dev.hopechat.net, else "development". */
export function monitoringEnvironment(hostname?: string): string {
  if (process.env.SENTRY_ENVIRONMENT) return process.env.SENTRY_ENVIRONMENT;
  if (hostname) {
    if (hostname === "dev.hopechat.net") return "staging";
    if (hostname.endsWith("hopechat.net")) return "production";
    return "development";
  }
  // Server side: both Vercel projects report VERCEL_ENV=production, so use
  // the branch that was deployed.
  const ref = process.env.VERCEL_GIT_COMMIT_REF;
  if (ref === "main") return "production";
  if (ref) return "staging";
  return process.env.NODE_ENV === "production" ? "production" : "development";
}

export const SENTRY_RELEASE = process.env.VERCEL_GIT_COMMIT_SHA || process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || undefined;

// Noise that isn't actionable: browser quirks and extensions.
export const IGNORED_ERRORS = [
  "ResizeObserver loop limit exceeded",
  "ResizeObserver loop completed with undelivered notifications",
  "Non-Error promise rejection captured",
  /^Script error\.?$/,
];

/**
 * Privacy: HopeChat handles private customer conversations and phone
 * numbers, so error reports carry the stack trace, page and opaque ids only.
 * Sentry v11 collects bodies, headers, cookies, query strings, DB data and
 * local variables by default; all of that is switched off here.
 */
export const DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
} as const;
