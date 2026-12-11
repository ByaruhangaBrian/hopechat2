"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CalendarPlus, Coins, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Action = "add_credits" | "extend_days";

/** Sticky bar shown when businesses are ticked on /admin/businesses. */
export function BulkActionsBar({
  selectedIds,
  onClear,
  onDone,
}: {
  selectedIds: string[];
  onClear: () => void;
  onDone: () => void;
}) {
  const [action, setAction] = useState<Action | null>(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  if (selectedIds.length === 0) return null;
  const n = selectedIds.length;
  const value = parseInt(amount, 10);
  const valid = Number.isInteger(value) && value > 0;

  const run = async () => {
    if (!action || !valid) return;
    setBusy(true);
    const res = await fetch("/api/admin/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        action === "add_credits"
          ? { action, businessIds: selectedIds, credits: value }
          : { action, businessIds: selectedIds, days: value },
      ),
    }).catch(() => null);
    setBusy(false);
    const json = (await res?.json().catch(() => null)) as { updated?: number; skipped?: number; error?: string } | null;
    if (!res?.ok) {
      toast.error(json?.error || "Bulk action failed");
      return;
    }
    if (action === "add_credits") {
      toast.success(`Added ${value.toLocaleString()} credits to ${json?.updated} business${json?.updated === 1 ? "" : "es"}`);
    } else {
      const skipped = json?.skipped ?? 0;
      toast.success(
        `Extended ${json?.updated} subscription${json?.updated === 1 ? "" : "s"} by ${value} days` +
          (skipped ? `. ${skipped} had no subscription and were skipped.` : ""),
      );
    }
    setAction(null);
    setAmount("");
    onDone();
  };

  return (
    <>
      <div className="sticky bottom-4 z-30 mx-auto flex w-fit items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-lg">
        <span className="pr-1 text-sm font-semibold text-foreground">{n} selected</span>
        <Button size="sm" variant="outline" onClick={() => setAction("add_credits")}>
          <Coins className="size-4" /> Add credits
        </Button>
        <Button size="sm" variant="outline" onClick={() => setAction("extend_days")}>
          <CalendarPlus className="size-4" /> Extend subscription
        </Button>
        <Button size="icon-sm" variant="ghost" onClick={onClear} aria-label="Clear selection">
          <X className="size-4" />
        </Button>
      </div>

      <Dialog open={action !== null} onOpenChange={(o) => !o && setAction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{action === "add_credits" ? "Add credits" : "Extend subscription"}</DialogTitle>
            <DialogDescription>
              {action === "add_credits"
                ? `Each of the ${n} selected businesses gets this many credits. Each top-up is logged as a manual admin transaction.`
                : `Moves the expiry and grace dates of each selected business's latest subscription forward. Businesses without a subscription are skipped.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="bulk-amount">{action === "add_credits" ? "Credits per business" : "Days to add"}</Label>
            <Input
              id="bulk-amount"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
              placeholder={action === "add_credits" ? "500" : "14"}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAction(null)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={run} disabled={busy || !valid}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              Apply to {n}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
