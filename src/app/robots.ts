import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { DOCS_HOST, DOCS_ORIGIN, LANDING_ORIGIN, isIndexableHost } from "@/lib/site";

// robots.txt is served per host because one deployment answers for the
// landing site, the app, the docs, and staging (dev.*). Only the public
// marketing and docs hosts are crawlable; everything else is disallowed
// so staging and the authed app never show up in search results.
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get("host")?.toLowerCase().split(":")[0] ?? "";

  if (!isIndexableHost(host)) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  if (host === DOCS_HOST) {
    return {
      rules: { userAgent: "*", allow: "/" },
      sitemap: `${DOCS_ORIGIN}/sitemap.xml`,
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/auth/"],
    },
    sitemap: `${LANDING_ORIGIN}/sitemap.xml`,
  };
}
