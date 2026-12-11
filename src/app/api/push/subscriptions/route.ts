import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/automations/admin-client";
import { checkRateLimitShared } from "@/lib/rate-limit-shared";
import { RATE_LIMITS, rateLimitResponse } from "@/lib/rate-limit";

// Register / update / remove this browser's push subscription.
// Rows are written with the service role (after checking the session) so
// an endpoint can move to whoever is signed in on a shared device.

const MODES = new Set(["needs_human", "all"]);

async function currentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("business_id")
    .eq("user_id", user.id)
    .maybeSingle();
  return { userId: user.id, businessId: (profile as { business_id: string | null } | null)?.business_id ?? null };
}

function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1000) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/** Subscribe (or re-subscribe) this device. Body: { subscription, mode?, show_preview? } */
export async function POST(req: Request) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = await checkRateLimitShared(`push:${me.userId}`, RATE_LIMITS.push);
  if (!limit.success) return rateLimitResponse(limit);
  if (!me.businessId) return NextResponse.json({ error: "No business found for this account" }, { status: 400 });

  const body = await req.json().catch(() => null);
  const sub = body?.subscription;
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  if (!isPushEndpoint(endpoint) || typeof p256dh !== "string" || typeof auth !== "string") {
    return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  }
  const mode = MODES.has(body?.mode) ? body.mode : "needs_human";
  const showPreview = body?.show_preview !== false;

  const { error } = await supabaseAdmin()
    .from("push_subscriptions")
    .upsert(
      {
        endpoint,
        p256dh,
        auth,
        user_id: me.userId,
        business_id: me.businessId,
        mode,
        show_preview: showPreview,
        user_agent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
      },
      { onConflict: "endpoint" },
    );
  if (error) {
    console.error("[push] subscribe failed:", error);
    return NextResponse.json({ error: "Could not save subscription" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

/** Change preferences for this device. Body: { endpoint, mode?, show_preview? } */
export async function PATCH(req: Request) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!isPushEndpoint(body?.endpoint)) return NextResponse.json({ error: "Invalid endpoint" }, { status: 400 });

  const update: Record<string, unknown> = {};
  if (MODES.has(body?.mode)) update.mode = body.mode;
  if (typeof body?.show_preview === "boolean") update.show_preview = body.show_preview;
  if (!Object.keys(update).length) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });

  const { error } = await supabaseAdmin()
    .from("push_subscriptions")
    .update(update)
    .eq("endpoint", body.endpoint)
    .eq("user_id", me.userId);
  if (error) return NextResponse.json({ error: "Could not update" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

/** Read this device's preferences. Query: ?endpoint=… */
export async function GET(req: Request) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const endpoint = new URL(req.url).searchParams.get("endpoint");
  if (!isPushEndpoint(endpoint)) return NextResponse.json({ subscription: null });
  const { data } = await supabaseAdmin()
    .from("push_subscriptions")
    .select("mode, show_preview")
    .eq("endpoint", endpoint)
    .eq("user_id", me.userId)
    .maybeSingle();
  return NextResponse.json({ subscription: data ?? null });
}

/** Unsubscribe this device. Body: { endpoint } */
export async function DELETE(req: Request) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!isPushEndpoint(body?.endpoint)) return NextResponse.json({ error: "Invalid endpoint" }, { status: 400 });
  await supabaseAdmin().from("push_subscriptions").delete().eq("endpoint", body.endpoint).eq("user_id", me.userId);
  return NextResponse.json({ ok: true });
}
