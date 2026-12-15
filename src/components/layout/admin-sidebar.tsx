"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { getAvatarGradient } from "@/lib/avatar-colors";
import {
  ShieldCheck,
  Building2,
  FileCode,
  Settings,
  LogOut,
  User,
  X,
  LayoutDashboard,
  ArrowLeft,
  Coins,
  CreditCard,
  Tag,
  Bell,
  Shield,
  Cpu,
  Activity,
  TrendingUp,
  Radio,
  Wallet,
  UserPlus,
  MonitorSmartphone,
  ShieldAlert,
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

export interface AdminNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface AdminNavGroup {
  title?: string;
  items: AdminNavItem[];
}

export const adminNavGroups: AdminNavGroup[] = [
  {
    items: [
      {
        href: "/admin",
        label: "Admin Overview",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "Tenants & Billing",
    items: [
      {
        href: "/admin/businesses",
        label: "Businesses & Billing",
        icon: Building2,
      },
      {
        href: "/admin/tenants",
        label: "Tenant Directory",
        icon: Coins,
      },
      {
        href: "/admin/payments",
        label: "Payments",
        icon: CreditCard,
      },
      {
        href: "/admin/pricing-tiers",
        label: "Pricing Tiers",
        icon: Tag,
      },
      {
        href: "/admin/revenue",
        label: "Revenue & Ledger",
        icon: TrendingUp,
      },
    ],
  },
  {
    title: "Operations & Monitoring",
    items: [
      {
        href: "/admin/alerts",
        label: "Alerts",
        icon: Bell,
      },
      {
        href: "/admin/leads",
        label: "Lead Recovery",
        icon: UserPlus,
      },
      {
        href: "/admin/health",
        label: "System Health",
        icon: Activity,
      },
      {
        href: "/admin/ai-usage",
        label: "AI Usage",
        icon: Cpu,
      },
      {
        href: "/admin/credits",
        label: "Credit Usage",
        icon: Wallet,
      },
      {
        href: "/admin/broadcast-monitor",
        label: "Broadcast Monitor",
        icon: Radio,
      },
    ],
  },
  {
    title: "Security & Audit",
    items: [
      {
        href: "/admin/activity",
        label: "User Sessions",
        icon: MonitorSmartphone,
      },
      {
        href: "/admin/impersonation-logs",
        label: "Impersonation Logs",
        icon: Shield,
      },
      {
        href: "/admin/logs",
        label: "System Logs",
        icon: FileCode,
      },
      {
        href: "/admin/settings",
        label: "System Settings",
        icon: Settings,
      },
    ],
  },
];

interface AdminSidebarProps {
  open?: boolean;
  onClose?: () => void;
}

export function AdminSidebar({ open = false, onClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const { profile, signOut } = useAuth();

  const [impersonatedName, setImpersonatedName] = useState<string | null>(null);

  useEffect(() => {
    const cookies = document.cookie.split(";");
    const nameCookie = cookies.find((c) =>
      c.trim().startsWith("impersonated_business_name=")
    );
    if (nameCookie) {
      setImpersonatedName(decodeURIComponent(nameCookie.split("=")[1]));
    }
  }, []);

  const stopImpersonating = async () => {
    const cookies = document.cookie.split(";");
    const idCookie = cookies.find((c) =>
      c.trim().startsWith("impersonated_business_id=")
    );
    const nameCookie = cookies.find((c) =>
      c.trim().startsWith("impersonated_business_name=")
    );
    const logIdCookie = cookies.find((c) =>
      c.trim().startsWith("impersonation_log_id=")
    );
    const businessId = idCookie?.trim().split("=")[1];
    const businessName = nameCookie
      ? decodeURIComponent(nameCookie.split("=")[1])
      : "";
    const logId = logIdCookie?.trim().split("=")[1] || undefined;

    if (businessId && businessName) {
      try {
        await fetch("/api/admin/impersonation-log", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessId,
            businessName,
            action: "end",
            logId,
          }),
        });
      } catch (err) {
        console.error("Failed to log impersonation end:", err);
      }
    }

    document.cookie =
      "impersonated_business_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie =
      "impersonated_business_name=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    document.cookie =
      "impersonation_log_id=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    window.location.href = "/admin/businesses";
  };

  useEffect(() => {
    onClose?.();
  }, [pathname, onClose]);

  return (
    <>
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-30 bg-background/80 backdrop-blur-sm transition-opacity lg:hidden",
          open
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex h-full w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform duration-200 ease-out will-change-transform",
          open ? "translate-x-0" : "-translate-x-full",
          "lg:static lg:z-0 lg:w-64 lg:translate-x-0 lg:transition-none"
        )}
        aria-label="Admin Sidebar"
      >
        {/* Header Branding */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-sidebar-border px-4">
          <Link href="/admin" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
            <div className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <ShieldCheck className="size-4" strokeWidth={2.4} />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="app-title text-[15px] leading-none text-sidebar-accent-foreground">
                  HopeChat
                </span>
                <span className="rounded-md bg-sidebar-primary px-1.5 py-px text-[11px] font-bold text-sidebar-primary-foreground">
                  Admin
                </span>
              </div>
              <span className="mt-0.5 text-[11px] font-medium text-sidebar-foreground/60">
                System Control Plane
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex size-7 items-center justify-center rounded-lg text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Active Impersonation Alert Banner */}
        {impersonatedName && (
          <div className="mx-3 mt-3 rounded-lg bg-sidebar-primary p-2.5 text-xs text-sidebar-primary-foreground">
            <div className="flex items-start gap-2">
              <ShieldAlert className="size-4 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium leading-tight">
                  Impersonating:{" "}
                  <span className="font-bold">
                    {impersonatedName}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={stopImpersonating}
                  className="mt-1 text-[11px] font-bold underline underline-offset-2"
                >
                  End Session &rarr;
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4 scrollbar-hide">
          {adminNavGroups.map((group, gIdx) => (
            <div key={group.title || `group-${gIdx}`} className="space-y-1">
              {group.title && (
                <div className="px-2 pt-1 pb-1 text-[11px] font-semibold text-sidebar-foreground/50 select-none">
                  {group.title}
                </div>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                          isActive
                            ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                            : "font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
                        )}
                      >
                        {isActive && (
                          <span className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-sidebar-primary" />
                        )}
                        <item.icon
                          className={cn(
                            "size-4 shrink-0 transition-colors",
                            isActive ? "text-sidebar-primary" : "text-sidebar-foreground/60 group-hover:text-sidebar-accent-foreground"
                          )}
                        />
                        <span className="flex-1 truncate tracking-tight">
                          {item.label}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {/* Quick return to tenant app */}
          <div className="pt-2 border-t border-sidebar-border/60">
            <Link
              href="/dashboard"
              className="group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-foreground/70 transition-transform duration-200 group-hover:-translate-x-0.5">
                <ArrowLeft className="size-3.5" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-sidebar-accent-foreground leading-tight">
                  Back to App
                </span>
                <span className="text-[11px] text-sidebar-foreground/55">
                  Tenant Workspace
                </span>
              </div>
            </Link>
          </div>
        </nav>

        {/* User profile section */}
        <div className="shrink-0 border-t border-sidebar-border p-2">
          <DropdownMenu>
            <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-sidebar-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
              <Avatar className="size-8 shrink-0 ring-1 ring-sidebar-border">
                {profile?.avatar_url ? (
                  <AvatarImage
                    src={profile.avatar_url}
                    alt={profile.full_name ?? "Admin Avatar"}
                  />
                ) : null}
                <AvatarFallback
                  className={cn(
                    "text-xs font-bold text-white select-none",
                    getAvatarGradient(profile?.full_name ?? profile?.email)
                  )}
                >
                  {profile?.full_name?.charAt(0)?.toUpperCase() ??
                    profile?.email?.charAt(0)?.toUpperCase() ??
                    "A"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-sidebar-accent-foreground">
                  {profile?.full_name ?? "Super Admin"}
                </p>
                <div className="flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-sidebar-primary" />
                  <p className="truncate text-[11px] text-sidebar-primary font-semibold">
                    Superadmin
                  </p>
                </div>
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              side="top"
              sideOffset={8}
              className="min-w-56 border-border shadow-xl p-1"
            >
              <div className="px-2 py-1.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  Control Plane Account
                </p>
                <p className="text-xs font-medium text-foreground truncate mt-0.5">
                  {profile?.email}
                </p>
              </div>
              <DropdownMenuSeparator className="bg-sidebar-border/50" />
              <DropdownMenuItem
                className="flex items-center gap-2 rounded-lg cursor-pointer text-xs"
                onClick={() => (window.location.href = "/settings?tab=profile")}
              >
                <User className="size-3.5" />
                Profile & Security
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-sidebar-border/50" />
              <DropdownMenuItem
                onClick={signOut}
                className="flex items-center gap-2 rounded-lg cursor-pointer text-xs text-destructive focus:bg-destructive/10 focus:text-destructive"
              >
                <LogOut className="size-3.5" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>
    </>
  );
}
