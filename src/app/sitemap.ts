import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { docsLinks } from "@/components/docs/nav";
import { DOCS_HOST, DOCS_ORIGIN, LANDING_ORIGIN, isIndexableHost } from "@/lib/site";

// Per-host sitemap: the landing host lists the marketing pages, the docs
// host lists the guides (served at the docs root via the proxy rewrite,
// so /docs/whatsapp is published as docs.hopechat.net/whatsapp). Any
// other host returns an empty sitemap.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const host = (await headers()).get("host")?.toLowerCase().split(":")[0] ?? "";
  if (!isIndexableHost(host)) return [];

  if (host === DOCS_HOST) {
    return docsLinks.map((item) => ({
      url: `${DOCS_ORIGIN}${item.href.replace(/^\/docs/, "") || "/"}`,
      changeFrequency: "monthly",
      priority: item.href === "/docs" ? 1 : 0.7,
    }));
  }

  return [
    { url: `${LANDING_ORIGIN}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${LANDING_ORIGIN}/request-demo`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${LANDING_ORIGIN}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${LANDING_ORIGIN}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
