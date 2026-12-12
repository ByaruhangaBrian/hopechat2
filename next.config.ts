import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

/**
 * Baseline security headers applied to every response.
 *
 * CSP ships as `Content-Security-Policy-Report-Only` so the browser
 * surfaces violations in the console without blocking anything — once
 * we have confidence nothing legit trips it (two deploys, a pass on
 * every route), flip the key to `Content-Security-Policy` to enforce.
 *
 * The rest of the headers are straight blocks, safe to enforce today:
 *   - HSTS: only meaningful on HTTPS (no-op on http://localhost).
 *   - X-Content-Type-Options / X-Frame-Options / Referrer-Policy:
 *     baseline OWASP hardening, no behavioural cost.
 *   - Permissions-Policy: we don't use camera / microphone / etc, so
 *     deny them. A supply-chain compromise or a forgotten plugin
 *     can't silently opt back in.
 */
const SECURITY_HEADERS = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  {
    key: "Content-Security-Policy-Report-Only",
    value: [
      "default-src 'self'",
      // Next.js needs 'unsafe-inline' for its inline hydration script
      // and 'unsafe-eval' in dev + some production optimisations.
      // Nonce-based CSP is a later project.
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com/gsi/client",
      // Tailwind + inline style attributes on lots of components.
      "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
      // Supabase public-bucket avatars, contact avatars (arbitrary
      // https URLs paste-able from the UI), OG images, data URLs for
      // tiny inline assets.
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      // Supabase REST + realtime (WSS). All Meta API calls happen
      // server-side, so graph.facebook.com does not belong here.
      // Sentry ingest receives error reports from the browser.
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io https://accounts.google.com/gsi/",
      // Google sign-in button (Google Identity Services) renders in an iframe.
      "frame-src https://accounts.google.com/gsi/",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
] as const;

const nextConfig: NextConfig = {
  typescript: {
    // `next build`'s own type-check step runs out of memory at Node's
    // default heap on low-memory build hosts, so it is skipped here.
    // Types are still enforced: CI runs `npm run typecheck` (plain tsc,
    // which fits in memory) on every push and PR to develop and main, so
    // only merge when CI is green.
    ignoreBuildErrors: true,
  },
  experimental: {
    cpus: 1,
    workerThreads: false,
  },

  /**
   * Cache-Control policy.
   *
   * Why this exists:
   *   Hostinger's CDN was applying `s-maxage=31536000` (1 year) to
   *   prerendered HTML pages by default. When a new deploy shipped
   *   fresh Turbopack chunk hashes, the edge kept serving year-old
   *   HTML referencing chunk filenames that no longer existed on
   *   disk — result: HTML 200, every /_next/static/*.js and .css
   *   came back 404, the page rendered unstyled. Private/incognito
   *   did nothing because the cache is server-side.
   *
   * Strategy:
   *   - /api/* — no-store. API responses are per-user and must never
   *     be shared across requests at the edge.
   *   - /_next/static/* — immutable for a year. Filenames are
   *     content-hashed, so a new build produces new filenames; the
   *     old ones are safe to keep indefinitely in caches.
   *   - Everything else — public, brief s-maxage + generous
   *     stale-while-revalidate. The edge serves instantly from cache
   *     for the first 5 min, then returns cached content while
   *     refreshing in the background for up to 24 h. A deploy's
   *     chunk-hash drift self-heals within ~5 min with no user-
   *     visible latency.
   *
   *   Note: dynamic dashboard routes (/inbox, /contacts, /pipelines,
   *   /broadcasts, etc.) are server-rendered per request — Next.js
   *   and Supabase auth already prevent them from being served
   *   from a shared cache. The s-maxage here is a ceiling; Next.js
   *   and auth middleware still set `private` / `no-store` for
   *   per-user responses.
   *
   *   Rule order matters: when two rules match a path and set the
   *   same header key, the LAST rule listed wins (see headers.md
   *   "Header Overriding Behavior"). The /:path* cache catch-all is
   *   therefore listed first, with the /api/* and /_next/static/*
   *   overrides AFTER it so no-store / immutable actually take
   *   effect. Security headers are appended via a separate catch-all
   *   rule below — it only sets security keys, so it never overrides
   *   a Cache-Control value.
   */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=0, s-maxage=300, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      // Production only: dev-server chunk names are NOT content-hashed, so
      // an immutable header there makes the browser keep stale CSS/JS
      // across edits (Next.js warns about this at startup).
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              source: "/_next/static/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
              ],
            },
          ]
        : []),
      {
        // The service worker must never be served from a cache. A stale
        // sw.js is an old worker that never un-installs itself, and the
        // browser gives it a 24h grace period before even checking for a
        // new one. `no-store` makes every page load re-fetch it, so a
        // deploy's SW changes take effect on the next navigation.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        // Keep every non-public host out of search results: the app
        // (app.hopechat.net), staging (dev.*), Vercel previews and
        // localhost. Only the landing and docs hosts are indexable; their
        // per-page robots metadata decides the rest. Mirrors
        // isIndexableHost() in src/lib/site.ts.
        source: "/:path*",
        missing: [
          { type: "host", value: "^(?:www\\.|docs\\.)?hopechat\\.net$" },
        ],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        // Security headers on every response, including /_next/static
        // assets (nosniff matters there) and /api/* (HSTS + referrer-
        // policy don't hurt).
        source: "/:path*",
        headers: [...SECURITY_HEADERS],
      },
    ];
  },
};

// Source-map upload to Sentry runs only when SENTRY_AUTH_TOKEN (plus
// SENTRY_ORG / SENTRY_PROJECT) is set, i.e. on Vercel once monitoring is
// configured. Local and CI builds are left exactly as before.
export default process.env.SENTRY_AUTH_TOKEN
  ? withSentryConfig(nextConfig, {
      silent: true,
      telemetry: false,
      widenClientFileUpload: true,
      // Upload maps to Sentry, then delete them so they aren't served publicly.
      sourcemaps: { deleteSourcemapsAfterUpload: true },
    })
  : nextConfig;
