import crypto from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_BUSINESSES = 200;
const MAX_CREDITS = 100_000;
const MAX_DAYS = 365;

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Bulk actions for super admins on /admin/businesses:
 *  - add_credits: one audited manual top-up per business (the ledger
 *    trigger adds the credits, same as the single top-up dialog)
 *  - extend_days: push the latest subscription's expiry and grace dates
 *    forward. Businesses without a subscription are reported as skipped.
 */
export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.app_metadata?.is_superadmin !== true) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const ids: unknown = body?.businessIds;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_BUSINESSES || !ids.every((x) => typeof x === "string")) {
    return NextResponse.json({ error: `Choose between 1 and ${MAX_BUSINESSES} businesses` }, { status: 400 });
  }
  const businessIds = Array.from(new Set(ids as string[]));
  const admin = createAdminClient();

  if (body?.action === "add_credits") {
    const credits = Number(body?.credits);
    if (!Number.isInteger(credits) || credits <= 0 || credits > MAX_CREDITS) {
      return NextResponse.json({ error: `Credits must be a whole number from 1 to ${MAX_CREDITS}` }, { status: 400 });
    }
    const batch = Date.now();
    const rows = businessIds.map((business_id) => ({
      business_id,
      amount_ugx: 0,
      credits_added: credits,
      payment_method: "manual_admin",
      payment_reference: `MANUAL-BULK-${batch}-${crypto.randomUUID().slice(0, 8)}`,
      status: "successful",
    }));
    const { error } = await admin.from("payment_transactions").insert(rows);
    if (error) {
      console.error("[admin bulk] add_credits failed:", error);
      return NextResponse.json({ error: "Couldn't add credits" }, { status: 500 });
    }
    return NextResponse.json({ ok: true, updated: businessIds.length, skipped: 0 });
  }

  if (body?.action === "extend_days") {
    const days = Number(body?.days);
    if (!Number.isInteger(days) || days <= 0 || days > MAX_DAYS) {
      return NextResponse.json({ error: `Days must be a whole number from 1 to ${MAX_DAYS}` }, { status: 400 });
    }
    const { data: subs, error } = await admin
      .from("subscriptions")
      .select("id, business_id, expires_on, grace_ends_on")
      .in("business_id", businessIds)
      .order("expires_on", { ascending: false });
    if (error) {
      console.error("[admin bulk] extend_days lookup failed:", error);
      return NextResponse.json({ error: "Couldn't load subscriptions" }, { status: 500 });
    }
    // Latest subscription per business.
    const latest = new Map<string, { id: string; expires_on: string; grace_ends_on: string }>();
    for (const s of subs ?? []) if (!latest.has(s.business_id)) latest.set(s.business_id, s);

    const today = new Date().toISOString().slice(0, 10);
    let updated = 0;
    for (const s of latest.values()) {
      // An already-lapsed subscription is extended from today, not from the
      // old expiry date, so the admin's "N more days" is what they get.
      const base = s.expires_on < today ? today : s.expires_on;
      const graceGap = Math.max(
        0,
        Math.round((new Date(s.grace_ends_on).getTime() - new Date(s.expires_on).getTime()) / 86_400_000),
      );
      const expires_on = addDays(base, days);
      const { error: upErr } = await admin
        .from("subscriptions")
        .update({ expires_on, grace_ends_on: addDays(expires_on, graceGap), updated_at: new Date().toISOString() })
        .eq("id", s.id);
      if (upErr) console.error("[admin bulk] extend_days update failed:", s.id, upErr);
      else updated += 1;
    }
    return NextResponse.json({ ok: true, updated, skipped: businessIds.length - latest.size });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
