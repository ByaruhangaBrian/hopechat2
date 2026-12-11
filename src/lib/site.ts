// Canonical hosts for the three zones served by this one deployment.
// The proxy (src/proxy.ts) routes requests between them; SEO files
// (robots.ts, sitemap.ts, root metadata) use them to decide what the
// public, indexable surface is. Every other host — app.*, dev.*,
// preview deployments, localhost — must stay out of search results.

export const LANDING_HOST = "hopechat.net";
export const APP_HOST = "app.hopechat.net";
export const DOCS_HOST = "docs.hopechat.net";
export const DOCS_LEGACY_HOST = "docs.hopechat2.vercel.app";
export const LANDING_HOSTS = new Set([LANDING_HOST, `www.${LANDING_HOST}`]);

export const LANDING_ORIGIN = `https://${LANDING_HOST}`;
export const DOCS_ORIGIN = `https://${DOCS_HOST}`;

/** Hosts whose pages may be indexed by search engines. */
export function isIndexableHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const h = host.toLowerCase().split(":")[0];
  return LANDING_HOSTS.has(h) || h === DOCS_HOST;
}
