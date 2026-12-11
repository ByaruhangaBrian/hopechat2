// Revenue and churn metrics for the super-admin revenue page.
// Pure functions over rows the page loads, so they're easy to test.

export interface TxRow {
  amount_ugx: number;
  status: string;
  timestamp: string;
}

export interface SubRow {
  business_id: string;
  amount_ugx: number;
  period_months: number;
  starts_on: string; // YYYY-MM-DD
  expires_on: string;
  grace_ends_on: string;
}

export interface MonthPoint {
  key: string; // YYYY-MM
  label: string; // "Dec"
  value: number;
}

export interface ChurnPoint {
  key: string;
  label: string;
  active: number; // businesses with a paid subscription at the start of the month
  churned: number; // of those, lapsed past grace this month without renewing
  rate: number; // churned / active, 0–1
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const isPaid = (s: string) => s === "success" || s === "successful";

function monthKeys(count: number, now: Date): { key: string; label: string; start: string; end: string }[] {
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    const key = d.toISOString().slice(0, 7);
    out.push({ key, label: MONTHS[d.getUTCMonth()], start: `${key}-01`, end: next.toISOString().slice(0, 10) });
  }
  return out;
}

/** Cash received per calendar month (successful payments only). */
export function monthlyRevenue(txs: TxRow[], months = 12, now = new Date()): MonthPoint[] {
  const buckets = monthKeys(months, now);
  const sums = new Map(buckets.map((b) => [b.key, 0]));
  for (const t of txs) {
    if (!isPaid(t.status)) continue;
    const key = t.timestamp.slice(0, 7);
    if (sums.has(key)) sums.set(key, (sums.get(key) ?? 0) + Number(t.amount_ugx));
  }
  return buckets.map((b) => ({ key: b.key, label: b.label, value: sums.get(b.key) ?? 0 }));
}

/** Monthly recurring revenue: active subscriptions spread over their period. */
export function currentMrr(subs: SubRow[], now = new Date()): number {
  const today = now.toISOString().slice(0, 10);
  let total = 0;
  for (const s of subs) {
    if (s.starts_on <= today && today <= s.expires_on && s.period_months > 0) {
      total += Number(s.amount_ugx) / s.period_months;
    }
  }
  return Math.round(total);
}

/**
 * Subscription churn per month. A business churns in the month its access
 * ends (past the grace period) when no later subscription continues it.
 */
export function monthlyChurn(subs: SubRow[], months = 6, now = new Date()): ChurnPoint[] {
  const byBiz = new Map<string, SubRow[]>();
  for (const s of subs) {
    const list = byBiz.get(s.business_id) ?? [];
    list.push(s);
    byBiz.set(s.business_id, list);
  }
  const today = now.toISOString().slice(0, 10);

  return monthKeys(months, now).map((m) => {
    let active = 0;
    let churned = 0;
    for (const list of byBiz.values()) {
      const activeAtStart = list.some((s) => s.starts_on <= m.start && m.start <= s.grace_ends_on);
      if (!activeAtStart) continue;
      active += 1;
      const lapsed = list.some(
        (s) =>
          s.grace_ends_on >= m.start &&
          s.grace_ends_on < m.end &&
          s.grace_ends_on < today &&
          !list.some((o) => o !== s && o.grace_ends_on > s.grace_ends_on && o.starts_on <= addDay(s.grace_ends_on)),
      );
      if (lapsed) churned += 1;
    }
    return { key: m.key, label: m.label, active, churned, rate: active ? churned / active : 0 };
  });
}

function addDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
