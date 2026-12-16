"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

/** Name of the automation this card manages, so it can find it again. */
const ENTRY_AUTOMATION_NAME = "Student tests: screening keyword";

type Automation = {
  id: string;
  name: string;
  is_active: boolean;
  trigger_type: string;
  trigger_config: { keywords?: string[] } | null;
};

/**
 * "Students start by sending TEST": one switch creates (or updates) the
 * keyword automation that runs the screening, so teachers never have to
 * build it by hand in Automations.
 */
export function StudentEntryCard({ entryId, hasRoutes }: { entryId: string | null; hasRoutes: boolean }) {
  const [automation, setAutomation] = useState<Automation | null>(null);
  const [keyword, setKeyword] = useState("TEST");
  const [phone, setPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const [aRes, wRes] = await Promise.all([
        fetch("/api/automations", { cache: "no-store" }),
        fetch("/api/whatsapp/config", { cache: "no-store" }),
      ]);
      if (aRes.ok) {
        const list = ((await aRes.json()).automations ?? []) as Automation[];
        const found = list.find((a) => a.name === ENTRY_AUTOMATION_NAME && a.trigger_type === "keyword_match") ?? null;
        setAutomation(found);
        if (found?.trigger_config?.keywords?.[0]) setKeyword(found.trigger_config.keywords[0]);
      }
      if (wRes.ok) {
        const w = await wRes.json();
        const digits = String(w?.phone_info?.display_phone_number ?? "").replace(/\D/g, "");
        setPhone(digits || null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function apply(active: boolean) {
    const kw = keyword.trim();
    if (!entryId) return toast.error("Save the screening first");
    if (!kw) return toast.error("Choose the word students send");
    const trigger_config = { keywords: [kw], match_type: "exact", case_sensitive: false };
    setSaving(true);
    try {
      const res = automation
        ? await fetch(`/api/automations/${automation.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ trigger_config, is_active: active }),
          })
        : await fetch("/api/automations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: ENTRY_AUTOMATION_NAME,
              description: "Created from Tests & Practice. Runs the class and subject screening.",
              trigger_type: "keyword_match",
              trigger_config,
              is_active: active,
              steps: [{ step_type: "dispatch_test", step_config: { test_id: entryId } }],
            }),
          });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save");
      toast.success(active ? `Students can now send “${kw}” to start` : "Keyword switched off");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  const link = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(keyword.trim() || "TEST")}` : null;
  const live = !!automation?.is_active;
  const dirty = !!automation && (automation.trigger_config?.keywords?.[0] ?? "") !== keyword.trim();

  return (
    <section className="bento space-y-4 p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tile-green text-white">
          <MessageCircle className="size-4" />
        </span>
        <div className="flex-1">
          <h2 className="app-title text-base">How students start</h2>
          <p className="text-xs text-muted-foreground">
            A student sends one word to your WhatsApp number, answers the screening, and lands in the right test.
          </p>
        </div>
        {loading ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : (
          <Switch
            checked={live}
            disabled={saving || !entryId}
            onCheckedChange={(v) => apply(v)}
            aria-label="Students can start a test with the keyword"
          />
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[200px_1fr] sm:items-end">
        <div className="space-y-1">
          <label className="text-xs font-medium" htmlFor="entry-kw">
            Word students send
          </label>
          <Input id="entry-kw" value={keyword} onChange={(e) => setKeyword(e.target.value)} className="h-9 uppercase" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dirty && (
            <Button size="sm" variant="outline" onClick={() => apply(live)} disabled={saving}>
              Save word
            </Button>
          )}
          {link && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(link);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} Copy link for students
            </Button>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {!entryId
          ? "Save the screening above first."
          : !hasRoutes
            ? "Add at least one test to the grid so students have somewhere to go."
            : live
              ? `On: “${keyword.trim()}” starts the screening.${link ? " Share the link in class groups, on posters or in the school newsletter." : ""}`
              : "Off: switch on when your tests are ready."}
        {!phone && !loading && " Connect WhatsApp in Settings to get a shareable link."}
      </p>
    </section>
  );
}
