"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { getAvatarGradient } from "@/lib/avatar-colors";
import {
  Building2,
  Activity,
  ArrowUpRight,
  Settings,
  Cpu,
  TrendingUp,
  Tag,
  Bell,
  ArrowRight,
  ShieldCheck,
  Server,
  AlertTriangle,
  CheckCircle2,
  Clock,
  WifiOff,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    businesses: 0,
    users: 0,
    messages: 0,
    activeToday: 0,
    aiMessages: 0,
  });
  const [topBusinesses, setTopBusinesses] = useState<any[]>([]);
  const [attention, setAttention] = useState<{
    pastDue: number;
    canceled: number;
    trialing: number;
    waDisconnected: number;
    httpErrors: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function fetchStats() {
      const yesterday = new Date();
      yesterday.setHours(yesterday.getHours() - 24);

      const [
        { count: bizCount },
        { count: userCount },
        { count: msgCount },
        { count: activeCount },
        { count: aiCount },
        { data: businesses },
        { count: pastDue },
        { count: canceled },
        { count: trialing },
        { data: waConfigs },
        { count: httpErrors },
      ] = await Promise.all([
        supabase.from("businesses").select("*", { count: "exact", head: true }),
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase.from("messages").select("*", { count: "exact", head: true }),
        supabase
          .from("messages")
          .select("*", { count: "exact", head: true })
          .gt("created_at", yesterday.toISOString()),
        supabase
          .from("messages")
          .select("*", { count: "exact", head: true })
          .eq("is_ai_response", true),
        supabase
          .from("businesses")
          .select("id, name, slug, created_at, status")
          .limit(6)
          .order("created_at", { ascending: false }),
        supabase.from("businesses").select("id", { count: "exact", head: true }).eq("status", "past_due"),
        supabase.from("businesses").select("id", { count: "exact", head: true }).eq("status", "canceled"),
        supabase.from("businesses").select("id", { count: "exact", head: true }).eq("status", "trialing"),
        supabase.from("whatsapp_config").select("status"),
        supabase
          .from("http_logs")
          .select("id", { count: "exact", head: true })
          .gte("created_at", yesterday.toISOString())
          .gt("status_code", 499),
      ]);

      setAttention({
        pastDue: pastDue || 0,
        canceled: canceled || 0,
        trialing: trialing || 0,
        waDisconnected: ((waConfigs ?? []) as { status: string | null }[]).filter((w) => w.status !== "connected").length,
        httpErrors: httpErrors || 0,
      });

      setStats({
        businesses: bizCount || 0,
        users: userCount || 0,
        messages: msgCount || 0,
        activeToday: activeCount || 0,
        aiMessages: aiCount || 0,
      });

      setTopBusinesses(businesses || []);
      setLoading(false);
    }
    fetchStats();
  }, [supabase]);

  const aiRatio = stats.messages > 0 ? (stats.aiMessages / stats.messages) * 100 : 0;
  // Estimated cost: $0.0005 per AI response
  const estimatedAiCost = stats.aiMessages * 0.0005;

  const cards = [
    {
      title: "Total Businesses",
      value: stats.businesses.toLocaleString(),
      icon: Building2,
      description: "Registered tenant accounts",
    },
    {
      title: "Active Today",
      value: stats.activeToday.toLocaleString(),
      icon: Activity,
      description: "Messages in the last 24h",
    },
    {
      title: "AI Automation",
      value: `${aiRatio.toFixed(1)}%`,
      icon: Cpu,
      description: "Automated vs Human ratio",
    },
    {
      title: "Est. Platform Spend",
      value: `$${estimatedAiCost.toFixed(2)}`,
      icon: TrendingUp,
      description: "Aggregate Gemini AI spend",
    },
  ];

  const quickActions = [
    {
      label: "Businesses & Billing",
      href: "/admin/businesses",
      description: "Inspect tenants, balances, and quotas",
      icon: Building2,
    },
    {
      label: "Pricing Tiers",
      href: "/admin/pricing-tiers",
      description: "Configure subscription plans & features",
      icon: Tag,
    },
    {
      label: "System Alerts",
      href: "/admin/alerts",
      description: "Audit triggered threshold warnings",
      icon: Bell,
    },
    {
      label: "Platform Credentials",
      href: "/admin/settings",
      description: "WhatsApp, Gemini, & system keys",
      icon: Settings,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Top Header Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-2">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="flex items-center gap-1.5 rounded-full bg-tile-amber px-2.5 py-0.5 text-xs font-bold text-tile-amber-ink">
              <ShieldCheck className="size-3" />
              Root Control Plane
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
              <span className="size-1.5 rounded-full bg-primary" />
              Live Telemetry
            </span>
          </div>
          <h2 className="app-title mt-2 text-2xl text-foreground sm:text-[1.75rem]">
            Platform at a glance
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            System-wide multi-tenant performance, usage metrics, and platform telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/health"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-card px-4 shadow-sm text-[13px] font-semibold text-foreground transition-colors hover:bg-accent"
          >
            <Server className="size-3.5 text-primary" />
            Infrastructure Status
          </Link>
          <Link
            href="/admin/businesses"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Building2 className="size-3.5" />
            Manage Tenants
          </Link>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, i) => {
          const tile = ADMIN_TILES[i % ADMIN_TILES.length];
          return (
          <div
            key={card.title}
            className={`relative flex min-h-[9.5rem] flex-col overflow-hidden rounded-[1.25rem] p-5 shadow-[0_8px_24px_-12px_rgb(28_35_51/0.35)] ${tile.tile}`}
          >
            <span aria-hidden className="pointer-events-none absolute -right-6 -bottom-8 size-28 rounded-full border-[10px] border-current opacity-[0.08]" />
            <div className="flex items-start justify-between">
              <span aria-hidden className={`flex size-9 items-center justify-center rounded-full ${tile.chip}`}>
                <card.icon className="size-4" />
              </span>
            </div>
            <div className="app-title mt-auto pt-4 text-[2rem] tabular-nums">
              {loading ? (
                <div className={`h-8 w-20 animate-pulse rounded-full ${tile.chip}`} />
              ) : (
                card.value
              )}
            </div>
            <p className="mt-1 text-[13px] font-semibold opacity-90">{card.title}</p>
            <p className="mt-0.5 text-xs opacity-80">{card.description}</p>
          </div>
          );
        })}
      </div>

      {/* 2-Column Section: Recent Businesses + Quick Actions & Health */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left Column: Recent Businesses Table (3 cols) */}
        <Card className="lg:col-span-3 bg-card overflow-hidden">
          <CardHeader className="border-b border-border/50 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-foreground">
                  Recent Businesses
                </CardTitle>
                <CardDescription className="text-xs">
                  Latest tenant organizations onboarded to HopeChat.
                </CardDescription>
              </div>
              <Link
                href="/admin/businesses"
                className="group inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                View all
                <ArrowRight className="size-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border/50 hover:bg-transparent bg-muted/30">
                  <TableHead className="text-xs font-semibold text-muted-foreground py-3 pl-5">
                    Tenant
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground py-3">
                    Created
                  </TableHead>
                  <TableHead className="text-[11px] font-bold text-muted-foreground text-right py-3 pr-5">
                    Status
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <TableRow key={i} className="animate-pulse border-b border-border/30">
                      <TableCell colSpan={3} className="h-14 bg-muted/10 px-5" />
                    </TableRow>
                  ))
                ) : topBusinesses.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="text-center py-8 text-sm text-muted-foreground"
                    >
                      No registered businesses found.
                    </TableCell>
                  </TableRow>
                ) : (
                  topBusinesses.map((biz) => (
                    <TableRow
                      key={biz.id}
                      className="group border-b border-border/40 hover:bg-muted/40 transition-colors"
                    >
                      <TableCell className="py-3 pl-5">
                        <Link href={`/admin/businesses/${biz.id}`} className="flex items-center gap-3 focus-visible:outline-none">
                          <div
                            className={cn(
                              "flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white shadow-sm select-none transition-transform duration-200 group-hover:scale-105",
                              getAvatarGradient(biz.name || biz.slug)
                            )}
                          >
                            {biz.name?.charAt(0)?.toUpperCase() || "B"}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {biz.name}
                            </p>
                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                              {biz.slug}
                            </p>
                          </div>
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground py-3">
                        {new Date(biz.created_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="text-right py-3 pr-5">
                        <StatusBadge status={biz.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Right Column: Quick Actions & Live Services (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Actions */}
          <Card className="bg-card border-border shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="border-b border-border/50 pb-3">
              <CardTitle className="text-sm font-bold text-foreground">
                Administrative Shortcuts
              </CardTitle>
              <CardDescription className="text-xs">
                Instant access to core superadmin controls.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-3 grid gap-2">
              {quickActions.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group flex items-center justify-between rounded-xl border border-border/60 p-2.5 hover:bg-muted/50 hover:border-border transition-all duration-200"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground transition-colors group-hover:border-primary/30 group-hover:text-primary">
                      <action.icon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                        {action.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {action.description}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                </Link>
              ))}
            </CardContent>
          </Card>

          {/* Needs attention — real counts, each links to the filtered view */}
          <Card className="bg-card border-border shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="border-b border-border/50 pb-3">
              <CardTitle className="text-sm font-bold text-foreground">Needs attention</CardTitle>
              <CardDescription className="text-xs">Tenants and services that may need a follow-up.</CardDescription>
            </CardHeader>
            <CardContent className="p-2">
              {!attention ? (
                <div className="space-y-2 p-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-9 animate-pulse rounded-lg bg-muted/50" />
                  ))}
                </div>
              ) : (
                <ul>
                  {(
                    [
                      { label: "Past-due subscriptions", count: attention.pastDue, href: "/admin/businesses?status=past_due", icon: Clock, tone: "warn" },
                      { label: "Canceled businesses", count: attention.canceled, href: "/admin/businesses?status=canceled", icon: XCircle, tone: "bad" },
                      { label: "WhatsApp not connected", count: attention.waDisconnected, href: "/admin/tenants", icon: WifiOff, tone: "warn" },
                      { label: "Server errors (24h)", count: attention.httpErrors, href: "/admin/logs", icon: AlertTriangle, tone: "bad" },
                      { label: "Businesses on trial", count: attention.trialing, href: "/admin/businesses?status=trialing", icon: Building2, tone: "info" },
                    ] as { label: string; count: number; href: string; icon: LucideIcon; tone: "warn" | "bad" | "info" }[]
                  ).map((row) => (
                    <li key={row.label}>
                      <AttentionRow {...row} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string | null }) {
  const map: Record<string, { label: string; className: string }> = {
    active: { label: "Active", className: "border-primary/25 bg-primary/10 text-primary" },
    trialing: { label: "Trial", className: "border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-400" },
    past_due: { label: "Past due", className: "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400" },
    canceled: { label: "Canceled", className: "border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400" },
  };
  const s = (status && map[status]) || { label: status || "Unknown", className: "border-border text-muted-foreground" };
  return (
    <Badge variant="secondary" className={cn("border px-2 py-0.5 text-[10px] font-semibold", s.className)}>
      {s.label}
    </Badge>
  );
}

function AttentionRow({
  label,
  count,
  href,
  icon: Icon,
  tone,
}: {
  label: string;
  count: number;
  href: string;
  icon: LucideIcon;
  tone: "warn" | "bad" | "info";
}) {
  const clear = count === 0;
  const toneClass = clear
    ? "text-primary"
    : tone === "bad"
      ? "text-red-600 dark:text-red-400"
      : tone === "warn"
        ? "text-amber-600 dark:text-amber-400"
        : "text-sky-600 dark:text-sky-400";
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-lg px-2.5 py-2 text-xs transition-colors hover:bg-muted/60"
    >
      {clear && tone !== "info" ? (
        <CheckCircle2 className="size-4 shrink-0 text-primary" />
      ) : (
        <Icon className={cn("size-4 shrink-0", toneClass)} />
      )}
      <span className="flex-1 font-medium text-foreground">{label}</span>
      <span className={cn("font-mono text-sm font-bold tabular-nums", toneClass)}>{count.toLocaleString()}</span>
      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
    </Link>
  );
}

/** Filled KPI tiles in the soft bento palette (same as the business dashboard). */
const ADMIN_TILES = [
  { tile: "bg-tile-green text-tile-green-ink", chip: "bg-white/15" },
  { tile: "bg-tile-coral text-tile-coral-ink", chip: "bg-black/10" },
  { tile: "bg-tile-amber text-tile-amber-ink", chip: "bg-black/10" },
  { tile: "bg-tile-lavender text-tile-lavender-ink", chip: "bg-white/15" },
];
