import webpush from "web-push";
import { supabaseAdmin } from "@/lib/automations/admin-client";
import { canAccess, type Permissions } from "@/lib/permissions";

// Web push for the business app. Disabled (every call is a no-op) until
// the VAPID keys are configured:
//   NEXT_PUBLIC_VAPID_PUBLIC_KEY   shared with browsers to subscribe
//   VAPID_PRIVATE_KEY              server only, signs each push
//   VAPID_SUBJECT                  optional, defaults to mailto:info@hopechat.net
// Generate a pair with:  npx web-push generate-vapid-keys

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY ?? "";
const SUBJECT = process.env.VAPID_SUBJECT || "mailto:info@hopechat.net";

/** Overall cap so a slow push service never holds up the webhook for long. */
const SEND_TIMEOUT_MS = 4000;
const PREVIEW_MAX = 120;

let configured = false;
export function isPushConfigured(): boolean {
  if (!PUBLIC_KEY || !PRIVATE_KEY) return false;
  if (!configured) {
    webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);
    configured = true;
  }
  return true;
}

export interface PushPayload {
  title: string;
  body: string;
  /** Page to open when the notification is tapped. */
  url: string;
  /** Notifications with the same tag replace each other (one per chat). */
  tag?: string;
}

interface SubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  mode: "needs_human" | "all";
  show_preview: boolean;
}

type Audience = "needs_human" | "all_only";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  return Promise.race([promise, new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), ms))]);
}

/** Send one payload to a list of subscriptions, pruning ones the browser has revoked. */
async function deliver(rows: SubscriptionRow[], build: (row: SubscriptionRow) => PushPayload): Promise<number> {
  if (!rows.length || !isPushConfigured()) return 0;
  const db = supabaseAdmin();
  const dead: string[] = [];
  const delivered: string[] = [];

  await withTimeout(
    Promise.allSettled(
      rows.map(async (row) => {
        try {
          await webpush.sendNotification(
            { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
            JSON.stringify(build(row)),
            { TTL: 60 * 60 * 12, urgency: "high" },
          );
          delivered.push(row.id);
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          // 404/410: the user unsubscribed or reinstalled; the endpoint is gone for good.
          if (status === 404 || status === 410) dead.push(row.id);
          else console.error("[push] send failed:", status, (err as Error).message);
        }
      }),
    ),
    SEND_TIMEOUT_MS,
  );

  if (dead.length) await db.from("push_subscriptions").delete().in("id", dead);
  if (delivered.length) {
    await db.from("push_subscriptions").update({ last_success_at: new Date().toISOString() }).in("id", delivered);
  }
  return delivered.length;
}

/**
 * Subscriptions for a business whose owners may use the inbox.
 * `audience` picks which notification modes should hear about the event.
 */
async function inboxSubscribers(businessId: string, audience: Audience): Promise<SubscriptionRow[]> {
  const db = supabaseAdmin();
  let query = db
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth, mode, show_preview")
    .eq("business_id", businessId);
  if (audience === "all_only") query = query.eq("mode", "all");
  const { data: subs } = await query;
  const rows = (subs ?? []) as SubscriptionRow[];
  if (!rows.length) return [];

  // Respect per-member menu permissions: no inbox access, no chat alerts.
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: profiles } = await db
    .from("profiles")
    .select("user_id, role, permissions, business_id")
    .in("user_id", userIds);
  const allowed = new Set(
    ((profiles ?? []) as { user_id: string; role: string | null; permissions: Permissions | null; business_id: string | null }[])
      .filter((p) => p.business_id === businessId && canAccess(p.permissions, "inbox", p.role))
      .map((p) => p.user_id),
  );
  return rows.filter((r) => allowed.has(r.user_id));
}

function preview(text: string | null | undefined): string {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (!t) return "Sent an attachment";
  return t.length > PREVIEW_MAX ? `${t.slice(0, PREVIEW_MAX - 1)}…` : t;
}

/**
 * New inbound customer message. Members on "needs_human" hear about it only
 * when the AI will not answer this chat; members on "all" always do.
 */
export async function notifyInboundMessage(input: {
  businessId: string;
  conversationId: string;
  contactName: string;
  text: string | null | undefined;
}): Promise<void> {
  if (!isPushConfigured()) return;
  try {
    const db = supabaseAdmin();
    const { data: conv } = await db
      .from("conversations")
      .select("ai_enabled, human_takeover, escalated, paused")
      .eq("id", input.conversationId)
      .maybeSingle();
    const c = conv as { ai_enabled: boolean | null; human_takeover: boolean | null; escalated: boolean | null; paused: boolean | null } | null;
    const needsHuman = !c || !c.ai_enabled || !!c.human_takeover || !!c.escalated || !!c.paused;

    const rows = await inboxSubscribers(input.businessId, needsHuman ? "needs_human" : "all_only");
    await deliver(rows, (row) => ({
      title: input.contactName || "New WhatsApp message",
      body: row.show_preview ? preview(input.text) : "New message",
      url: `/inbox?c=${input.conversationId}`,
      tag: `chat-${input.conversationId}`,
    }));
  } catch (err) {
    console.error("[push] notifyInboundMessage failed:", err);
  }
}

/** The AI handed a chat to a human. Everyone with inbox access hears about it. */
export async function notifyHandoff(input: {
  businessId: string;
  conversationId: string;
  contactName?: string | null;
}): Promise<void> {
  if (!isPushConfigured()) return;
  try {
    const rows = await inboxSubscribers(input.businessId, "needs_human");
    if (!rows.length) return;
    let name = input.contactName;
    if (!name) {
      const { data } = await supabaseAdmin()
        .from("conversations")
        .select("contact:contacts(name, phone)")
        .eq("id", input.conversationId)
        .maybeSingle();
      const contact = (data as { contact: { name: string | null; phone: string | null } | null } | null)?.contact;
      name = contact?.name || contact?.phone || null;
    }
    await deliver(rows, () => ({
      title: "A customer needs you",
      body: `${name || "A customer"} was handed over from the AI assistant. Tap to reply.`,
      url: `/inbox?c=${input.conversationId}`,
      tag: `chat-${input.conversationId}`,
    }));
  } catch (err) {
    console.error("[push] notifyHandoff failed:", err);
  }
}

/** "Send test notification" from settings: only the caller's own devices. */
export async function sendTestPush(userId: string): Promise<number> {
  if (!isPushConfigured()) return 0;
  const { data } = await supabaseAdmin()
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth, mode, show_preview")
    .eq("user_id", userId);
  return deliver((data ?? []) as SubscriptionRow[], () => ({
    title: "Notifications are on",
    body: "You'll get alerts here when customers message you on WhatsApp.",
    url: "/inbox",
    tag: "hopechat-test",
  }));
}
