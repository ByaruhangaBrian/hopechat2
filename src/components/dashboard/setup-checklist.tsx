"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, Cpu, MessageSquare, Radio, Rocket, Users, X, Zap } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { createClient } from "@/lib/supabase/client";
import { filterNavItems } from "@/components/layout/sidebar";
import { canAccess } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface Step {
  id: string;
  title: string;
  description: string;
  href: string;
  /** Nav path the user must be able to open for this step to apply. */
  requires: string;
  icon: React.ComponentType<{ className?: string }>;
  done: boolean;
}

const DEFAULT_PROMPT_PREFIX = "You are a helpful customer service AI assistant.";

/**
 * "Get set up" card on the dashboard. Each step is checked against real
 * data, links straight to where it's done, and the card disappears once
 * everything is complete (or the user dismisses it for this business).
 */
export function SetupChecklist() {
  const { user, profile } = useAuth();
  const [status, setStatus] = useState<Record<string, boolean> | null>(null);
  const dismissKey = profile?.business_id ? `hopechat_setup_dismissed_${profile.business_id}` : null;
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (!dismissKey) return;
    setDismissed(localStorage.getItem(dismissKey) === "1");
  }, [dismissKey]);

  useEffect(() => {
    if (!user || !profile?.business_id) return;
    const supabase = createClient();
    let cancelled = false;
    (async () => {
      const [wa, contacts, automations, broadcasts, ai] = await Promise.all([
        supabase.from("whatsapp_config").select("status").eq("business_id", profile.business_id).maybeSingle(),
        supabase.from("contacts").select("id", { count: "exact", head: true }),
        supabase.from("automations").select("id", { count: "exact", head: true }),
        supabase.from("broadcasts").select("id", { count: "exact", head: true }),
        supabase.from("ai_settings").select("system_prompt, training_documents").eq("user_id", user.id).maybeSingle(),
      ]);
      if (cancelled) return;
      const aiRow = ai.data as { system_prompt?: string | null; training_documents?: string[] | null } | null;
      setStatus({
        whatsapp: (wa.data as { status?: string } | null)?.status === "connected",
        contacts: (contacts.count ?? 0) > 0,
        ai: Boolean(
          aiRow &&
            ((aiRow.training_documents?.length ?? 0) > 0 ||
              (aiRow.system_prompt && !aiRow.system_prompt.startsWith(DEFAULT_PROMPT_PREFIX))),
        ),
        automation: (automations.count ?? 0) > 0,
        broadcast: (broadcasts.count ?? 0) > 0,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [user, profile?.business_id]);

  if (!status || dismissed) return null;

  const allowed = new Set(filterNavItems(profile).map((i) => i.href));
  const canSettings = canAccess(profile?.permissions, "settings", profile?.role);

  const steps: Step[] = (
    [
      { id: "whatsapp", title: "Connect your WhatsApp number", description: "Link your number through the official WhatsApp Business API.", href: "/settings?tab=whatsapp", requires: canSettings ? "" : "settings", icon: MessageSquare },
      { id: "contacts", title: "Add or import contacts", description: "Upload a CSV or add your first customers.", href: "/contacts", requires: "/contacts", icon: Users },
      { id: "ai", title: "Train your AI assistant", description: "Add your prices, policies and FAQs so it answers accurately.", href: "/ai", requires: "/ai", icon: Cpu },
      { id: "automation", title: "Create your first automation", description: "Auto-reply to keywords or follow up new leads.", href: "/automations/new", requires: "/automations", icon: Zap },
      { id: "broadcast", title: "Send your first broadcast", description: "Reach your contacts with an approved template.", href: "/broadcasts/new", requires: "/broadcasts", icon: Radio },
    ] as Omit<Step, "done">[]
  )
    .filter((s) => !s.requires || allowed.has(s.requires))
    .map((s) => ({ ...s, done: status[s.id] ?? false }));

  const doneCount = steps.filter((s) => s.done).length;
  if (steps.length === 0 || doneCount === steps.length) return null;
  const pct = Math.round((doneCount / steps.length) * 100);
  const next = steps.find((s) => !s.done);

  const dismiss = () => {
    if (dismissKey) localStorage.setItem(dismissKey, "1");
    setDismissed(true);
  };

  return (
    <section
      aria-labelledby="setup-checklist-title"
      className="relative overflow-hidden rounded-xl border border-primary/25 bg-gradient-to-br from-primary/[0.07] via-card to-card p-4 shadow-sm"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Hide setup checklist"
        className="absolute right-2.5 top-2.5 flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" />
      </button>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
        <div className="lg:w-64 lg:shrink-0">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm shadow-primary/25">
              <Rocket className="size-4" />
            </span>
            <h2 id="setup-checklist-title" className="text-sm font-bold text-foreground">
              Get HopeChat ready
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {doneCount} of {steps.length} done. {next ? `Next up: ${next.title.toLowerCase()}.` : ""}
          </p>
          <div
            className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Setup progress"
          >
            <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <ol className="grid flex-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <li key={step.id}>
                <Link
                  href={step.href}
                  className={cn(
                    "group flex h-full items-start gap-3 rounded-lg border p-3 transition-all",
                    step.done
                      ? "border-border/60 bg-muted/30"
                      : "border-border bg-card hover:border-primary/40 hover:shadow-sm",
                    step === next && "ring-1 ring-primary/30",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full border",
                      step.done ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground",
                    )}
                  >
                    {step.done ? <Check className="size-3.5" /> : <Icon className="size-3.5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-xs font-semibold", step.done ? "text-muted-foreground line-through" : "text-foreground")}>
                      {step.title}
                    </span>
                    {!step.done && (
                      <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{step.description}</span>
                    )}
                  </span>
                  {!step.done && (
                    <ChevronRight className="mt-1 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
