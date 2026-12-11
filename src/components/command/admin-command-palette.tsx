"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { ArrowLeft, Building2, LogOut, Moon } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { createClient } from "@/lib/supabase/client";
import { adminNavGroups } from "@/components/layout/admin-sidebar";
import { CommandPalette, type CommandItem, type CommandSearchProvider } from "./command-palette";

function clean(q: string) {
  return q.replace(/[,()*%\\"':]/g, " ").replace(/\s+/g, " ").trim();
}

/** Ctrl/⌘+K for the super admin portal: every admin page + business lookup. */
export function AdminCommandPalette() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { theme, setTheme } = useTheme();

  const items = useMemo<CommandItem[]>(() => {
    const pages: CommandItem[] = adminNavGroups.flatMap((g) =>
      g.items.map((i) => ({
        id: `admin:${i.href}`,
        label: i.label,
        group: "Go to",
        hint: g.title,
        icon: i.icon,
        perform: () => router.push(i.href),
      })),
    );
    return [
      ...pages,
      { id: "gen:app", label: "Back to business app", group: "General", icon: ArrowLeft, keywords: "dashboard exit", perform: () => router.push("/dashboard") },
      {
        id: "gen:theme",
        label: theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
        group: "General",
        icon: Moon,
        keywords: "theme appearance",
        perform: () => setTheme(theme === "dark" ? "light" : "dark"),
      },
      { id: "gen:signout", label: "Sign out", group: "General", icon: LogOut, keywords: "logout", perform: () => void signOut() },
    ];
  }, [router, theme, setTheme, signOut]);

  const providers = useMemo<CommandSearchProvider[]>(
    () => [
      {
        group: "Businesses",
        search: async (q) => {
          const term = clean(q);
          if (!term) return [];
          const { data } = await createClient()
            .from("businesses")
            .select("id, name, status")
            .ilike("name", `%${term}%`)
            .order("created_at", { ascending: false })
            .limit(6);
          return ((data ?? []) as { id: string; name: string; status: string | null }[]).map((b) => ({
            id: `biz:${b.id}`,
            label: b.name,
            hint: b.status ?? undefined,
            group: "Businesses",
            icon: Building2,
            perform: () => router.push(`/admin/businesses/${b.id}`),
          }));
        },
      },
    ],
    [router],
  );

  return <CommandPalette items={items} providers={providers} placeholder="Search admin pages or businesses…" />;
}
