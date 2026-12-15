"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useTotalUnread } from "@/hooks/use-total-unread";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  GitBranch,
  Radio,
  Zap,
  FolderTree,
  Cpu,
  Settings,
  LogOut,
  User,
  X,
  ShieldCheck,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  CalendarCheck,
} from "lucide-react";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useState, useEffect } from "react";
import { ShieldAlert } from "lucide-react";
import { canAccess, type PermissionKey } from "@/lib/permissions";
import { getAvatarGradient } from "@/lib/avatar-colors";
import type { Profile } from "@/hooks/use-auth";

export interface AppNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: "Overview" | "Engage" | "Grow";
  /** Extra words for command-palette search. */
  keywords?: string;
}

export const navItems: AppNavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Overview", keywords: "home analytics" },
  { href: "/inbox", label: "Inbox", icon: MessageSquare, group: "Engage", keywords: "chats conversations messages" },
  { href: "/contacts", label: "Contacts", icon: Users, group: "Engage", keywords: "customers leads people" },
  { href: "/broadcasts", label: "Broadcasts", icon: Radio, group: "Engage", keywords: "campaigns bulk sms blast" },
  { href: "/bookings", label: "Bookings", icon: CalendarCheck, group: "Engage", keywords: "appointments calendar cal.com" },
  { href: "/pipelines", label: "Pipelines", icon: GitBranch, group: "Grow", keywords: "deals sales kanban" },
  { href: "/automations", label: "Automations", icon: Zap, group: "Grow", keywords: "flows bots workflows drip" },
  { href: "/dashboard/menus", label: "Tests & Practice", icon: FolderTree, group: "Grow", keywords: "quiz exams screening" },
  { href: "/ai", label: "AI Hub", icon: Cpu, group: "Grow", keywords: "assistant knowledge training" },
];

const NAV_GROUP_ORDER: AppNavItem["group"][] = ["Overview", "Engage", "Grow"];

export const permissionByPath: Record<string, PermissionKey> = {
  "/dashboard": "dashboard",
  "/inbox": "inbox",
  "/contacts": "contacts",
  "/pipelines": "pipelines",
  "/broadcasts": "broadcasts",
  "/bookings": "bookings",
  "/automations": "automations",
  "/dashboard/menus": "automations",
  "/ai": "ai",
};


const featureGates: Record<string, string> = {
  "/inbox": "inbox_enabled",
  "/contacts": "contacts_enabled",
  "/pipelines": "pipelines_enabled",
  "/broadcasts": "broadcasts_enabled",
  "/automations": "automations_enabled",
  "/ai": "ai_enabled",
};

/**
 * Nav items this user may see: the business must have the module enabled
 * and the user must hold the matching permission. Shared by the sidebar,
 * mobile tab bar and command palette so they never disagree.
 */
export function filterNavItems(profile: Profile | null | undefined): AppNavItem[] {
  const features = (profile?.business?.features || {}) as Record<string, unknown>;
  return navItems.filter((item) => {
    const flag = featureGates[item.href];
    const featureEnabled = !flag || features[flag] !== false;
    const permKey = permissionByPath[item.href];
    const permissionEnabled = !permKey || canAccess(profile?.permissions, permKey, profile?.role);
    return featureEnabled && permissionEnabled;
  });
}

interface SidebarProps {
  /** Controlled on mobile by the Header's hamburger button. Ignored on lg+. */
  open?: boolean;
  onClose?: () => void;
}

export function Sidebar({ open = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { profile, signOut } = useAuth();
  const totalUnread = useTotalUnread();
  const { theme, setTheme } = useTheme();

  const bottomNavItems = [
    ...(profile?.is_superadmin
      ? [{ href: "/admin", label: "System Admin", icon: ShieldCheck }]
      : []),
    ...(canAccess(profile?.permissions, "settings", profile?.role)
      ? [{ href: "/settings", label: "Settings", icon: Settings }]
      : []),
  ];

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [impersonatedName, setImpersonatedName] = useState<string | null>(null);
  const [consentPending, setConsentPending] = useState(false);

  // Load and save collapse state
  useEffect(() => {
    const saved = localStorage.getItem("sidebar-collapsed");
    if (saved !== null) setIsCollapsed(saved === "true");
  }, []);

  const toggleCollapse = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    localStorage.setItem("sidebar-collapsed", String(next));
  };

  useEffect(() => {
    const cookies = document.cookie.split(';');
    const nameCookie = cookies.find(c => c.trim().startsWith('impersonated_business_name='));
    if (nameCookie) {
      setImpersonatedName(decodeURIComponent(nameCookie.split('=')[1]));
    }
  }, []);

  // Persistent consent badge — shows while a dismissed (unaccepted) consent
  // notice remains pending; clicking reopens the notice.
  useEffect(() => {
    const onPendingChange = (e: Event) => {
      setConsentPending((e as CustomEvent<{ pending: boolean }>).detail?.pending === true);
    };
    window.addEventListener('hopechat:consent-pending', onPendingChange);
    return () => window.removeEventListener('hopechat:consent-pending', onPendingChange);
  }, []);

  const openConsentNotice = () => {
    window.dispatchEvent(new CustomEvent('hopechat:consent-open'));
  };

  const stopImpersonating = async () => {
    const cookies = document.cookie.split(';');
    const idCookie = cookies.find(c => c.trim().startsWith('impersonated_business_id='));
    const nameCookie = cookies.find(c => c.trim().startsWith('impersonated_business_name='));
    const logIdCookie = cookies.find(c => c.trim().startsWith('impersonation_log_id='));
    const businessId = idCookie?.trim().split('=')[1];
    const businessName = nameCookie ? decodeURIComponent(nameCookie.split('=')[1]) : "";
    const logId = logIdCookie?.trim().split('=')[1] || undefined;

    if (businessId && businessName) {
      try {
        await fetch("/api/admin/impersonation-log", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ businessId, businessName, action: "end", logId }),
        });
      } catch (err) {
        console.error("Failed to log impersonation end:", err);
      }
    }

    document.cookie = "impersonated_business_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = "impersonated_business_name=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie = "impersonation_log_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    window.location.href = "/admin/businesses";
  };

  useEffect(() => {
    onClose?.();
  }, [pathname, onClose]);

  const filteredNavItems = filterNavItems(profile);
  const groupedNav = NAV_GROUP_ORDER.map((group) => ({
    group,
    items: filteredNavItems.filter((i) => i.group === group),
  })).filter((g) => g.items.length > 0);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <TooltipProvider delay={0}>
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-30 bg-background/80 backdrop-blur-sm transition-opacity lg:hidden",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex h-full flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-300 ease-in-out",
          isCollapsed ? "w-20" : "w-64",
          open ? "translate-x-0" : "-translate-x-full",
          "lg:static lg:z-0 lg:translate-x-0 lg:transition-all",
        )}
        aria-label="Primary"
      >
        {/* Logo row */}
        <div className={cn(
          "flex h-14 shrink-0 flex-col justify-center border-b border-sidebar-border px-3.5 transition-all duration-300",
          isCollapsed && "items-center px-0"
        )}>
          <div className="flex items-center gap-2.5">
            <Link href="/dashboard" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar">
              <MessageSquare className="size-4" strokeWidth={2.4} />
            </Link>
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <span className="app-title block truncate text-[15px] leading-none text-sidebar-accent-foreground">
                  HopeChat
                </span>
                <span className="mt-0.5 block truncate text-[11px] font-medium text-sidebar-foreground/60 leading-tight">
                  {profile?.business?.name || "Business"}
                </span>
              </div>
            )}
            {!isCollapsed && (
              <button
                type="button"
                onClick={onClose}
                className="flex size-7 items-center justify-center rounded-md text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:hidden"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {impersonatedName && !isCollapsed && (
          <div className="bg-sidebar-primary px-3 py-2 text-sidebar-primary-foreground">
            <div className="flex items-start gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium leading-tight">
                  Impersonating: <span className="font-bold">{impersonatedName}</span>
                </p>
                <button 
                  onClick={stopImpersonating}
                  className="text-[11px] font-semibold underline underline-offset-2"
                >
                  Stop
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main navigation */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto scrollbar-hide px-2 py-1.5">
          {groupedNav.map(({ group, items }) => (
            <div key={group} className="pb-1.5">
              {group !== "Overview" &&
                (isCollapsed ? (
                  <div className="mx-3 my-1.5 h-px bg-sidebar-border/60" />
                ) : (
                  <p className="px-2 pb-1 pt-3 text-[11px] font-semibold text-sidebar-foreground/50 select-none">
                    {group}
                  </p>
                ))}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
                  const showUnread = item.href === "/inbox" && totalUnread > 0;
                  const content = (
                    <NavLink
                      href={item.href}
                      label={item.label}
                      icon={item.icon}
                      isActive={isActive}
                      isCollapsed={isCollapsed}
                      badge={showUnread ? totalUnread : undefined}
                    />
                  );
                  return (
                    <li key={item.href}>
                      {isCollapsed ? (
                        <Tooltip>
                          <TooltipTrigger render={<div />}>{content}</TooltipTrigger>
                          <TooltipContent side="right" className="bg-sidebar-accent text-sidebar-foreground border-sidebar-border">
                            {item.label}
                            {showUnread ? ` (${totalUnread} unread)` : ""}
                          </TooltipContent>
                        </Tooltip>
                      ) : content}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {!isCollapsed && <div className="mx-2 my-1.5 h-px bg-sidebar-border/50" />}

          <ul className="space-y-0.5">
            {bottomNavItems.map((item) => {
              const isActive = pathname.startsWith(item.href);
              const content = (
                <NavLink
                  href={item.href}
                  label={item.label}
                  icon={item.icon}
                  isActive={isActive}
                  isCollapsed={isCollapsed}
                />
              );

              return (
                <li key={item.href}>
                  {isCollapsed ? (
                    <Tooltip>
                      <TooltipTrigger>{content}</TooltipTrigger>
                      <TooltipContent side="right" className="bg-sidebar-accent text-sidebar-foreground border-sidebar-border">
                        {item.label}
                      </TooltipContent>
                    </Tooltip>
                  ) : content}
                </li>
              );
            })}
          </ul>

          {consentPending && (
            <ul className="space-y-0.5 mt-1">
              <li>
                <button
                  type="button"
                  onClick={openConsentNotice}
                  className={cn(
                    "group flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left transition-all duration-150",
                    "text-sidebar-primary hover:bg-sidebar-accent",
                    isCollapsed && "justify-center px-0 py-1.5"
                  )}
                >
                  <ShieldAlert className="size-3.5 shrink-0 transition-transform duration-150 group-hover:scale-110" />
                  {!isCollapsed && (
                    <>
                      <span className="flex-1 text-[13px] font-medium leading-none">Review terms</span>
                      <span className="size-1.5 rounded-full bg-sidebar-primary" />
                    </>
                  )}
                </button>
              </li>
            </ul>
          )}
        </nav>

        {/* User section + Collapse toggle */}
        <div className={cn(
          "shrink-0 p-2 border-t border-sidebar-border",
          isCollapsed ? "flex flex-col items-center gap-1.5" : "flex items-center justify-between gap-1.5"
        )}>
          <div className={isCollapsed ? "" : "min-w-0 flex-1"}>
            <DropdownMenu>
              <DropdownMenuTrigger className={cn(
                "flex w-full items-center gap-2 rounded-lg p-1 text-left transition-colors duration-150 hover:bg-sidebar-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                isCollapsed && "justify-center p-0 h-8 w-8"
              )}>
                <Avatar className="size-7 shrink-0 ring-1 ring-sidebar-border">
                  {profile?.avatar_url ? (
                    <AvatarImage src={profile.avatar_url} alt={profile.full_name ?? "Avatar"} />
                  ) : null}
                  <AvatarFallback className={cn("text-[10px] font-bold text-white select-none", getAvatarGradient(profile?.full_name ?? profile?.email))}>
                    {profile?.full_name?.charAt(0)?.toUpperCase() ?? profile?.email?.charAt(0)?.toUpperCase() ?? "U"}
                  </AvatarFallback>
                </Avatar>
                {!isCollapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-sidebar-accent-foreground leading-tight">
                      {profile?.full_name ?? "User"}
                    </p>
                    <p className="truncate text-[11px] capitalize text-sidebar-foreground/55 leading-tight">
                      {profile?.role || "Team Member"}
                    </p>
                  </div>
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="right" sideOffset={12} className="w-56 border-border shadow-xl">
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
                      <Settings className="size-4" /> Settings
                    </DropdownMenuItem>
                  )}
                </div>
                
                <DropdownMenuSeparator className="bg-sidebar-border/50" />
                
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

                <DropdownMenuSeparator className="bg-sidebar-border/50" />
                
                <div className="p-2">
                  <DropdownMenuItem onClick={signOut} className="rounded-lg flex items-center gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive">
                    <LogOut className="size-4" /> Sign out
                  </DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Collapse toggle (Desktop only) */}
          <button
            onClick={toggleCollapse}
            className="hidden size-7 shrink-0 items-center justify-center rounded-md text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring lg:flex"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? <ChevronRight className="size-3.5" /> : <ChevronLeft className="size-3.5" />}
          </button>
        </div>
      </aside>
    </TooltipProvider>
  );
}

interface NavLinkProps {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  isCollapsed: boolean;
  badge?: number;
}

/** One sidebar row: neutral icon, green accent only for the active page. */
function NavLink({ href, label, icon: Icon, isActive, isCollapsed, badge }: NavLinkProps) {
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      aria-label={isCollapsed ? label : undefined}
      className={cn(
        "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
        isActive
          ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
          : "font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground",
        isCollapsed && "justify-center px-0",
      )}
    >
      {isActive && !isCollapsed && (
        <span className="absolute -left-2 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-sidebar-primary" />
      )}
      <Icon
        className={cn(
          "size-4 shrink-0 transition-colors",
          isActive ? "text-sidebar-primary" : "text-sidebar-foreground/60 group-hover:text-sidebar-accent-foreground",
        )}
      />
      {!isCollapsed && <span className="flex-1 truncate leading-none tracking-tight">{label}</span>}
      {badge !== undefined && badge > 0 && (
        isCollapsed ? (
          <span className="absolute right-2 top-1 size-2 rounded-full bg-sidebar-primary ring-2 ring-sidebar" />
        ) : (
          <span className="min-w-5 rounded-full bg-sidebar-primary px-1.5 py-0.5 text-center text-[11px] font-bold leading-none text-sidebar-primary-foreground tabular-nums">
            {badge > 99 ? "99+" : badge}
          </span>
        )
      )}
    </Link>
  );
}
