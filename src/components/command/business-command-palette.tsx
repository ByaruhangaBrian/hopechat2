"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  BookOpen,
  CreditCard,
  Link2,
  LogOut,
  Mail,
  MessageSquare,
  Moon,
  Plus,
  ShieldCheck,
  Smartphone,
  Tags,
  User,
  UserRound,
  UsersRound,
  FileText,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { canAccess } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/client";
import { filterNavItems } from "@/components/layout/sidebar";
import { CommandPalette, type CommandItem, type CommandSearchProvider } from "./command-palette";

const DOCS_URL = "https://docs.hopechat.net";

/** Strip PostgREST filter syntax characters from user input. */
function clean(q: string) {
  return q.replace(/[,()*%\\"':]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Ctrl/⌘+K palette for the business app: every page the user may open,
 * settings tabs, quick actions, and live search over contacts and chats.
 */
export function BusinessCommandPalette() {
  const router = useRouter();
  const { profile, signOut } = useAuth();
  const { theme, setTheme } = useTheme();

  const can = (key: Parameters<typeof canAccess>[1]) => canAccess(profile?.permissions, key, profile?.role);
  const canSettings = can("settings");
  const canContacts = can("contacts");
  const canInbox = can("inbox");
  const canBroadcasts = can("broadcasts");
  const canAutomations = can("automations");

  const items = useMemo<CommandItem[]>(() => {
    const go = (href: string) => () => router.push(href);
    const pages: CommandItem[] = filterNavItems(profile).map((n) => ({
      id: `page:${n.href}`,
      label: n.label,
      group: "Go to",
      icon: n.icon,
      keywords: n.keywords,
      perform: go(n.href),
    }));

    const actions: CommandItem[] = [
      ...(canBroadcasts
        ? [{ id: "act:new-broadcast", label: "New broadcast", group: "Create", icon: Plus, keywords: "campaign send bulk", perform: go("/broadcasts/new") }]
        : []),
      ...(canAutomations
        ? [{ id: "act:new-automation", label: "New automation", group: "Create", icon: Plus, keywords: "flow bot workflow", perform: go("/automations/new") }]
        : []),
      ...(canContacts
        ? [{ id: "act:contacts", label: "Add or import contacts", group: "Create", icon: Plus, keywords: "csv upload customer", perform: go("/contacts") }]
        : []),
    ];

    const settings: CommandItem[] = canSettings
      ? [
          { id: "set:profile", label: "Profile & notifications", icon: User, keywords: "name password avatar account push alerts notifications phone" },
          { id: "set:whatsapp", label: "WhatsApp connection", icon: Smartphone, keywords: "number api connect meta" },
          { id: "set:templates", label: "Message templates", icon: FileText, keywords: "meta approved template" },
          { id: "set:tags", label: "Tags", icon: Tags, keywords: "labels" },
          { id: "set:integrations", label: "Integrations", icon: Link2, keywords: "google sheets cal.com webhook" },
          { id: "set:billing", label: "Billing & credits", icon: CreditCard, keywords: "plan subscription top up mobile money pay" },
          { id: "set:users", label: "Team members", icon: UsersRound, keywords: "invite users staff permissions" },
        ].map((s) => ({
          ...s,
          group: "Settings",
          perform: go(`/settings?tab=${s.id.split(":")[1]}`),
        }))
      : [{ id: "set:profile", label: "Profile", group: "Settings", icon: User, perform: go("/settings?tab=profile") }];

    const general: CommandItem[] = [
      {
        id: "gen:theme",
        label: theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
        group: "General",
        icon: Moon,
        keywords: "theme appearance dark light",
        perform: () => setTheme(theme === "dark" ? "light" : "dark"),
      },
      { id: "gen:docs", label: "Help & setup guides", group: "General", icon: BookOpen, keywords: "docs documentation how to", perform: () => window.open(DOCS_URL, "_blank", "noopener") },
      { id: "gen:support", label: "Email support", group: "General", icon: Mail, keywords: "help contact", perform: () => { window.location.href = "mailto:info@hopechat.net"; } },
      ...(profile?.is_superadmin
        ? [{ id: "gen:admin", label: "System Admin", group: "General", icon: ShieldCheck, keywords: "super admin", perform: go("/admin") }]
        : []),
      { id: "gen:signout", label: "Sign out", group: "General", icon: LogOut, keywords: "log out logout", perform: () => void signOut() },
    ];

    return [...pages, ...actions, ...settings, ...general];
  }, [profile, router, theme, setTheme, signOut, canSettings, canContacts, canBroadcasts, canAutomations]);

  const providers = useMemo<CommandSearchProvider[]>(() => {
    const list: CommandSearchProvider[] = [];
    if (canContacts) {
      list.push({
        group: "Contacts",
        search: async (q) => {
          const term = clean(q);
          if (!term) return [];
          const { data } = await createClient()
            .from("contacts")
            .select("id, name, phone")
            .or(`name.ilike.*${term}*,phone.ilike.*${term}*`)
            .limit(5);
          return ((data ?? []) as { id: string; name: string | null; phone: string | null }[]).map((c) => ({
            id: `contact:${c.id}`,
            label: c.name || c.phone || "Unnamed contact",
            hint: c.name ? c.phone ?? undefined : undefined,
            group: "Contacts",
            icon: UserRound,
            perform: () => router.push(`/contacts?id=${c.id}`),
          }));
        },
      });
    }
    if (canInbox) {
      list.push({
        group: "Conversations",
        search: async (q) => {
          const term = clean(q);
          if (!term) return [];
          const supabase = createClient();
          const { data: contacts } = await supabase
            .from("contacts")
            .select("id")
            .or(`name.ilike.*${term}*,phone.ilike.*${term}*`)
            .limit(50);
          const ids = ((contacts ?? []) as { id: string }[]).map((c) => c.id);
          const clauses = [`last_message_text.ilike.*${term}*`];
          if (ids.length) clauses.push(`contact_id.in.(${ids.join(",")})`);
          const { data } = await supabase
            .from("conversations")
            .select("id, last_message_text, contact:contacts(name, phone)")
            .or(clauses.join(","))
            .order("last_message_at", { ascending: false })
            .limit(5);
          type Row = { id: string; last_message_text: string | null; contact: { name: string | null; phone: string | null } | null };
          return ((data ?? []) as unknown as Row[]).map((c) => ({
            id: `conv:${c.id}`,
            label: c.contact?.name || c.contact?.phone || "Conversation",
            hint: c.last_message_text ?? undefined,
            group: "Conversations",
            icon: MessageSquare,
            perform: () => router.push(`/inbox?c=${c.id}`),
          }));
        },
      });
    }
    return list;
  }, [canContacts, canInbox, router]);

  return <CommandPalette items={items} providers={providers} />;
}
