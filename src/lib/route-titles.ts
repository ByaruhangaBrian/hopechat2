// Page titles + breadcrumbs for the app header (business app and super
// admin). Longest matching prefix wins, so nested routes like
// /admin/businesses/<id> get their own crumb trail.

export interface Crumb {
  label: string;
  href?: string;
}

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/dashboard/menus": "Tests & Practice",
  "/menus": "Tests & Practice",
  "/inbox": "Inbox",
  "/contacts": "Contacts",
  "/pipelines": "Pipelines",
  "/broadcasts": "Broadcasts",
  "/broadcasts/new": "New broadcast",
  "/bookings": "Bookings",
  "/automations": "Automations",
  "/automations/new": "New automation",
  "/ai": "AI Hub",
  "/settings": "Settings",

  "/admin": "Admin Overview",
  "/admin/businesses": "Businesses & Billing",
  "/admin/tenants": "Tenant Directory",
  "/admin/payments": "Payments",
  "/admin/pricing-tiers": "Pricing Tiers",
  "/admin/revenue": "Revenue & Ledger",
  "/admin/alerts": "Alerts",
  "/admin/leads": "Lead Recovery",
  "/admin/health": "System Health",
  "/admin/ai-usage": "AI Usage",
  "/admin/credits": "Credit Usage",
  "/admin/broadcast-monitor": "Broadcast Monitor",
  "/admin/activity": "User Sessions",
  "/admin/impersonation-logs": "Impersonation Logs",
  "/admin/logs": "System Logs",
  "/admin/settings": "System Settings",
};

// Detail routes: parent path → label for the dynamic child segment.
const DETAIL_LABELS: { pattern: RegExp; parent: string; label: (m: RegExpMatchArray) => string }[] = [
  { pattern: /^\/admin\/businesses\/[^/]+$/, parent: "/admin/businesses", label: () => "Business details" },
  { pattern: /^\/broadcasts\/(?!new$)[^/]+$/, parent: "/broadcasts", label: () => "Broadcast report" },
  { pattern: /^\/automations\/[^/]+\/edit$/, parent: "/automations", label: () => "Edit automation" },
  { pattern: /^\/automations\/[^/]+\/logs$/, parent: "/automations", label: () => "Run history" },
];

function titleFor(path: string): string | undefined {
  return TITLES[path];
}

/** Title for the header, falling back to the nearest known parent. */
export function getRouteTitle(pathname: string): string {
  return getBreadcrumbs(pathname).at(-1)?.label ?? "Dashboard";
}

/**
 * Crumb trail for a path. Top-level pages return a single crumb; nested
 * pages return parent → child so users can step back up.
 */
export function getBreadcrumbs(pathname: string): Crumb[] {
  const path = pathname.replace(/\/+$/, "") || "/";

  for (const d of DETAIL_LABELS) {
    const m = path.match(d.pattern);
    if (m) {
      return [
        ...(d.parent.startsWith("/admin/") ? [{ label: "Admin", href: "/admin" }] : []),
        { label: titleFor(d.parent) ?? d.parent, href: d.parent },
        { label: d.label(m) },
      ];
    }
  }

  const exact = titleFor(path);
  if (exact) {
    // Sub-pages of a section (e.g. /broadcasts/new) link back to the section.
    const parent = path.split("/").slice(0, -1).join("/");
    const parentTitle = parent && parent !== "/admin" ? titleFor(parent) : undefined;
    if (parentTitle && parent !== "/dashboard") {
      return [{ label: parentTitle, href: parent }, { label: exact }];
    }
    return [{ label: exact }];
  }

  // Unknown deeper path: use the longest known prefix.
  const prefix = Object.keys(TITLES)
    .filter((p) => path.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0];
  return [{ label: prefix ? TITLES[prefix] : "Dashboard" }];
}
