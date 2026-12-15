"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "next-themes";
import { canAccess } from "@/lib/permissions";
import { ChevronRight, LogOut, Menu, Search, Settings as SettingsIcon, User, Sun, Moon } from "lucide-react";
import { getBreadcrumbs } from "@/lib/route-titles";
import { openCommandPalette } from "@/components/command/command-palette";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationsPopover } from "@/components/notifications/notifications-popover";

interface HeaderProps {
  /** Wired to the shell's drawer state. Used only on mobile — the
   *  hamburger button is hidden on lg+. */
  onOpenSidebar?: () => void;
}

export function Header({ onOpenSidebar }: HeaderProps) {
  const pathname = usePathname();
  const { profile, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const crumbs = getBreadcrumbs(pathname);
  const title = crumbs.at(-1)?.label ?? "Dashboard";

  const initial =
    profile?.full_name?.charAt(0)?.toUpperCase() ??
    profile?.email?.charAt(0)?.toUpperCase() ??
    "U";

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 bg-background/85 backdrop-blur-md px-3.5 lg:px-6 sticky top-0 z-30">
      <div className="flex min-w-0 items-center gap-3">
        {/* Hamburger — mobile only */}
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open menu"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:hidden"
        >
          <Menu className="size-4.5" />
        </button>
        <div className="min-w-0">
          {crumbs.length > 1 && (
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-xs font-medium text-muted-foreground sm:flex">
              {crumbs.slice(0, -1).map((c) => (
                <span key={c.label} className="flex items-center gap-1">
                  {c.href ? (
                    <Link href={c.href} className="hover:text-foreground hover:underline underline-offset-2">
                      {c.label}
                    </Link>
                  ) : (
                    c.label
                  )}
                  <ChevronRight className="size-3 opacity-60" />
                </span>
              ))}
            </nav>
          )}
          <h1 className="app-title truncate text-lg sm:text-xl leading-tight text-foreground">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Command palette trigger: full search field on desktop, icon on mobile */}
        <button
          type="button"
          onClick={openCommandPalette}
          className="hidden h-10 w-56 cursor-pointer items-center gap-2 rounded-full bg-card px-4 text-[13px] text-muted-foreground shadow-[0_1px_2px_rgb(28_35_51/0.05),0_4px_14px_-6px_rgb(28_35_51/0.1)] transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:flex lg:w-72"
        >
          <Search className="size-3.5 shrink-0" />
          <span className="flex-1 truncate text-left">Search or jump to…</span>
          <kbd className="rounded-full border border-border bg-muted px-2 py-px text-[11px] font-semibold">Ctrl K</kbd>
        </button>
        <button
          type="button"
          onClick={openCommandPalette}
          aria-label="Search"
          className="flex size-10 items-center justify-center rounded-full bg-card text-muted-foreground shadow-sm transition-colors hover:text-foreground md:hidden"
        >
          <Search className="size-4" />
        </button>

        {/* Notification Bell next to Account Icon */}
        <NotificationsPopover />

        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex items-center gap-2.5 rounded-full bg-card p-1 pr-1 shadow-sm transition-colors sm:pr-3 duration-150 hover:bg-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-accent"
            aria-label="Open account menu"
          >
            <Avatar className="size-8 ring-1 ring-border">
              {profile?.avatar_url ? (
                <AvatarImage src={profile.avatar_url} alt={profile.full_name ?? "Avatar"} />
              ) : null}
              <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
                {initial}
              </AvatarFallback>
            </Avatar>
            <div className="hidden flex-col items-start text-left sm:flex">
              <span className="text-xs font-bold text-foreground leading-tight">
                {profile?.full_name ?? "User"}
              </span>
              <span className="text-[11px] text-muted-foreground capitalize leading-tight">
                {profile?.role || "Admin"}
              </span>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={8}
            className="w-56 border-border shadow-xl"
          >
            <div className="px-2 py-2">
              <p className="text-xs font-semibold text-muted-foreground mb-1.5 px-2">Account</p>
              <DropdownMenuItem
                render={
                  <Link href="/settings?tab=profile" className="rounded-lg flex items-center gap-2" />
                }
              >
                <User className="size-4" /> Profile
              </DropdownMenuItem>
              {canAccess(profile?.permissions, "settings", profile?.role) && (
                <DropdownMenuItem
                  render={
                    <Link href="/settings?tab=whatsapp" className="rounded-lg flex items-center gap-2" />
                  }
                >
                  <SettingsIcon className="size-4" /> Settings
                </DropdownMenuItem>
              )}
            </div>
            
            <DropdownMenuSeparator className="bg-border/50" />
            
            <div className="px-2 py-2">
              <p className="text-xs font-semibold text-muted-foreground mb-1.5 px-2">Appearance</p>
              <DropdownMenuItem 
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="rounded-lg flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
                  <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                </div>
                <div className="size-2 rounded-full bg-primary" />
              </DropdownMenuItem>
            </div>

            <DropdownMenuSeparator className="bg-border/50" />
            
            <div className="p-2">
              <DropdownMenuItem onClick={signOut} className="rounded-lg flex items-center gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive">
                <LogOut className="size-4" /> Sign out
              </DropdownMenuItem>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
