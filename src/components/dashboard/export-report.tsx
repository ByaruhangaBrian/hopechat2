"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Download, Loader2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { createClient } from "@/lib/supabase/client";
import { downloadCsv, toCsv } from "@/lib/csv-export";
import { cn } from "@/lib/utils";

const PRESETS = [
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
] as const;

const MAX_DAYS = 366;

function isoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return isoDate(d);
}

interface ReportRow {
  day: string;
  new_conversations: number;
  messages_in: number;
  messages_out: number;
  ai_replies: number;
  new_contacts: number;
}

/**
 * "Export" on the dashboard: a daily activity report for any date range
 * as CSV (opens in Excel or Google Sheets). Counts come from the
 * daily_activity_report database function, scoped to the user's business.
 */
export function ExportReport({ businessName }: { businessName?: string }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(isoDate(new Date()));
  const [busy, setBusy] = useState(false);

  const span = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000) + 1;
  const invalid = !from || !to || span < 1 || span > MAX_DAYS;

  const run = async () => {
    if (invalid) return;
    setBusy(true);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Kampala";
    const { data, error } = await createClient().rpc("daily_activity_report", { p_from: from, p_to: to, p_tz: tz });
    setBusy(false);
    if (error) {
      console.error("[report] export failed:", error);
      toast.error("Couldn't build the report. Please try again.");
      return;
    }
    const rows = (data ?? []) as ReportRow[];
    const totals = rows.reduce(
      (t, r) => ({
        c: t.c + Number(r.new_conversations),
        i: t.i + Number(r.messages_in),
        o: t.o + Number(r.messages_out),
        a: t.a + Number(r.ai_replies),
        k: t.k + Number(r.new_contacts),
      }),
      { c: 0, i: 0, o: 0, a: 0, k: 0 },
    );
    const csv = toCsv(
      ["Date", "New conversations", "Messages received", "Messages sent", "AI replies", "New contacts"],
      [
        ...rows.map((r) => [r.day, r.new_conversations, r.messages_in, r.messages_out, r.ai_replies, r.new_contacts]),
        ["Total", totals.c, totals.i, totals.o, totals.a, totals.k],
      ],
    );
    const slug = (businessName || "hopechat").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    downloadCsv(`${slug}-activity-${from}-to-${to}.csv`, csv);
    toast.success("Report downloaded");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-foreground shadow-xs transition-colors hover:bg-muted">
        <Download className="size-3.5" /> Export
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-3">
        <div className="space-y-3">
          <div>
            <p className="text-sm font-semibold text-foreground">Activity report</p>
            <p className="text-xs text-muted-foreground">
              Daily conversations, messages, AI replies and new contacts, as a CSV for Excel or Google Sheets.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => {
              const active = from === daysAgo(p.days - 1) && to === isoDate(new Date());
              return (
                <button
                  key={p.days}
                  type="button"
                  onClick={() => {
                    setFrom(daysAgo(p.days - 1));
                    setTo(isoDate(new Date()));
                  }}
                  className={cn(
                    "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                    active ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-xs font-medium text-muted-foreground">
              From
              <input
                type="date"
                value={from}
                max={to}
                onChange={(e) => setFrom(e.target.value)}
                className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-muted-foreground">
              To
              <input
                type="date"
                value={to}
                min={from}
                max={isoDate(new Date())}
                onChange={(e) => setTo(e.target.value)}
                className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground"
              />
            </label>
          </div>
          {span > MAX_DAYS && <p className="text-xs text-destructive">Choose a range of one year or less.</p>}

          <button
            type="button"
            onClick={run}
            disabled={busy || invalid}
            className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-primary text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
            Download CSV
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
