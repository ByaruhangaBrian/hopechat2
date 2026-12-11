"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTotalUnread } from "@/hooks/use-total-unread";
import { filterNavItems } from "@/components/layout/sidebar";
import { cn } from "@/lib/utils";

// Pages that get a slot in the bar, in order of preference. Users without
// access to some of them get the next allowed page instead.
const PREFERRED = ["/dashboard", "/inbox", "/contacts", "/broadcasts", "/pipelines", "/automations"];
const SLOTS = 4;

/**
 * Thumb-reachable navigation for phones (the PWA's main surface). The
 * last slot opens the full sidebar drawer for everything else.
 */
export function MobileTabBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const pathname = usePathname();
  const { profile } = useAuth();
  const totalUnread = useTotalUnread();

  const allowed = filterNavItems(profile);
  const tabs = PREFERRED.map((href) => allowed.find((i) => i.href === href))
    .filter((i): i is NonNullable<typeof i> => Boolean(i))
    .slice(0, SLOTS);

  return (
    <nav
      aria-label="Main"
      className="shrink-0 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
        {tabs.map((tab) => {
          const isActive = pathname === tab.href || (tab.href !== "/dashboard" && pathname.startsWith(tab.href));
          const Icon = tab.icon;
          const badge = tab.href === "/inbox" ? totalUnread : 0;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex h-14 flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {isActive && <span className="absolute inset-x-6 top-0 h-0.5 rounded-b-full bg-primary" />}
                <span className="relative">
                  <Icon className="size-5" />
                  {badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-primary px-1 text-center text-[9px] font-bold leading-4 text-primary-foreground">
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate px-1">{tab.label === "Dashboard" ? "Home" : tab.label}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={onOpenMenu}
            className="flex h-14 w-full flex-col items-center justify-center gap-1 text-[10px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <Menu className="size-5" />
            More
          </button>
        </li>
      </ul>
    </nav>
  );
}
