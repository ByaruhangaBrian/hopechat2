"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { currentMrr, monthlyChurn, monthlyRevenue, type SubRow, type TxRow } from "@/lib/admin/revenue-metrics";

const ugxShort = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`;
const ugx = (n: number) => `UGX ${Math.round(n).toLocaleString()}`;

/** MRR, monthly revenue (12 months) and subscription churn (6 months). */
export function RevenueInsights() {
  const [txs, setTxs] = useState<TxRow[] | null>(null);
  const [subs, setSubs] = useState<SubRow[] | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const since = new Date();
    since.setUTCMonth(since.getUTCMonth() - 12, 1);
    void (async () => {
      const [t, s] = await Promise.all([
        supabase
          .from("payment_transactions")
          .select("amount_ugx, status, timestamp")
          .in("status", ["success", "successful"])
          .gte("timestamp", since.toISOString())
          .limit(10000),
        supabase
          .from("subscriptions")
          .select("business_id, amount_ugx, period_months, starts_on, expires_on, grace_ends_on")
          .limit(10000),
      ]);
      setTxs((t.data ?? []) as TxRow[]);
      setSubs((s.data ?? []) as SubRow[]);
    })();
  }, []);

  const revenue = useMemo(() => (txs ? monthlyRevenue(txs, 12) : []), [txs]);
  const churn = useMemo(() => (subs ? monthlyChurn(subs, 6) : []), [subs]);
  const mrr = useMemo(() => (subs ? currentMrr(subs) : 0), [subs]);

  if (!txs || !subs) {
    return (
      <Card className="border-border bg-card">
        <CardContent className="flex h-40 items-center justify-center">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const thisMonth = revenue[revenue.length - 1]?.value ?? 0;
  const lastMonth = revenue[revenue.length - 2]?.value ?? 0;
  const delta = lastMonth ? (thisMonth - lastMonth) / lastMonth : null;
  const maxRev = Math.max(1, ...revenue.map((r) => r.value));
  const latestChurn = churn[churn.length - 2]; // last complete month
  const maxRate = Math.max(0.05, ...churn.map((c) => c.rate));

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="border-border bg-card lg:col-span-2">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <CardTitle className="text-base">Monthly revenue</CardTitle>
              <CardDescription>Successful payments, last 12 months</CardDescription>
            </div>
            <div className="flex gap-6 text-right">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">MRR</p>
                <p className="text-lg font-bold tabular-nums text-foreground">{ugx(mrr)}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">This month</p>
                <p className="text-lg font-bold tabular-nums text-foreground">
                  {ugx(thisMonth)}
                  {delta !== null && (
                    <span className={`ml-1.5 text-xs font-semibold ${delta >= 0 ? "text-primary" : "text-destructive"}`}>
                      {delta >= 0 ? "+" : ""}
                      {Math.round(delta * 100)}%
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex h-44 items-end gap-1.5" role="img" aria-label="Monthly revenue bar chart">
            {revenue.map((r, i) => {
              const last = i === revenue.length - 1;
              return (
                <div key={r.key} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[10px] tabular-nums text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                    {ugxShort(r.value)}
                  </span>
                  <div
                    title={`${r.key}: ${ugx(r.value)}`}
                    className={`w-full rounded-t-[4px] ${last ? "bg-primary" : "bg-primary/45"} transition-colors group-hover:bg-primary`}
                    style={{ height: `${Math.max(r.value ? 3 : 1, (r.value / maxRev) * 100)}%` }}
                  />
                  <span className="text-[10px] text-muted-foreground">{r.label}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Subscription churn</CardTitle>
          <CardDescription>
            Paying businesses that lapsed past grace without renewing
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold tabular-nums text-foreground">
            {latestChurn ? `${Math.round(latestChurn.rate * 1000) / 10}%` : "—"}
          </p>
          <p className="text-xs text-muted-foreground">
            {latestChurn
              ? `${latestChurn.churned} of ${latestChurn.active} in ${latestChurn.label}`
              : "No paid subscriptions yet"}
          </p>
          <div className="mt-4 flex h-24 items-end gap-2" role="img" aria-label="Monthly churn rate chart">
            {churn.map((c) => (
              <div key={c.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <div
                  title={`${c.key}: ${c.churned} of ${c.active} churned`}
                  className={`w-full rounded-t-[4px] ${c.rate > 0.1 ? "bg-destructive/70" : "bg-muted-foreground/35"}`}
                  style={{ height: `${Math.max(c.active ? 3 : 1, (c.rate / maxRate) * 100)}%` }}
                />
                <span className="text-[10px] text-muted-foreground">{c.label}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
