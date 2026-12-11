import { beforeEach, describe, expect, it, vi } from "vitest";

// ── Fakes ────────────────────────────────────────────────────────────
const sent: { endpoint: string; payload: { title: string; body: string; url: string } }[] = [];
const deleted: string[][] = [];

vi.mock("web-push", () => ({
  default: {
    setVapidDetails: vi.fn(),
    sendNotification: vi.fn(async (sub: { endpoint: string }, body: string) => {
      if (sub.endpoint.includes("gone")) throw Object.assign(new Error("Gone"), { statusCode: 410 });
      sent.push({ endpoint: sub.endpoint, payload: JSON.parse(body) });
    }),
  },
}));

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};

// Minimal chainable query builder over the in-memory tables.
function query(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let op: "select" | "delete" | "update" = "select";
  const api = {
    select: () => api,
    eq: (col: string, val: unknown) => (filters.push((r) => r[col] === val), api),
    in: (col: string, vals: unknown[]) => (filters.push((r) => vals.includes(r[col])), api),
    delete: () => ((op = "delete"), api),
    update: () => ((op = "update"), api),
    maybeSingle: async () => ({ data: run()[0] ?? null }),
    then: (resolve: (v: { data: Row[] }) => void) => resolve({ data: run() }),
  };
  function run() {
    const rows = (tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
    if (op === "delete") deleted.push(rows.map((r) => r.id as string));
    return rows;
  }
  return api;
}

vi.mock("@/lib/automations/admin-client", () => ({
  supabaseAdmin: () => ({ from: (t: string) => query(t) }),
}));

const BIZ = "biz-1";
const CONV = "conv-1";

function sub(id: string, user: string, mode: "needs_human" | "all", extra: Row = {}) {
  return { id, user_id: user, business_id: BIZ, endpoint: `https://push.example/${id}`, p256dh: "k", auth: "a", mode, show_preview: true, ...extra };
}

async function load() {
  vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "pub");
  vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
  vi.resetModules();
  return import("./send");
}

beforeEach(() => {
  sent.length = 0;
  deleted.length = 0;
  tables.push_subscriptions = [sub("s1", "u-human", "needs_human"), sub("s2", "u-all", "all")];
  tables.profiles = [
    { user_id: "u-human", business_id: BIZ, role: "owner", permissions: null },
    { user_id: "u-all", business_id: BIZ, role: "owner", permissions: null },
  ];
  tables.conversations = [{ id: CONV, ai_enabled: true, human_takeover: false, escalated: false, paused: false }];
});

describe("notifyInboundMessage", () => {
  it("only alerts 'every message' subscribers when the AI is handling the chat", async () => {
    const { notifyInboundMessage } = await load();
    await notifyInboundMessage({ businessId: BIZ, conversationId: CONV, contactName: "Amina", text: "Hello" });
    expect(sent.map((s) => s.endpoint)).toEqual(["https://push.example/s2"]);
    expect(sent[0].payload).toMatchObject({ title: "Amina", body: "Hello", url: `/inbox?c=${CONV}` });
  });

  it("alerts everyone when a person has taken over the chat", async () => {
    tables.conversations[0].human_takeover = true;
    const { notifyInboundMessage } = await load();
    await notifyInboundMessage({ businessId: BIZ, conversationId: CONV, contactName: "Amina", text: "Hello" });
    expect(sent).toHaveLength(2);
  });

  it("hides the message text when preview is off", async () => {
    tables.push_subscriptions = [sub("s2", "u-all", "all", { show_preview: false })];
    const { notifyInboundMessage } = await load();
    await notifyInboundMessage({ businessId: BIZ, conversationId: CONV, contactName: "Amina", text: "secret" });
    expect(sent[0].payload.body).toBe("New message");
  });

  it("skips members without inbox access", async () => {
    tables.conversations[0].ai_enabled = false;
    tables.profiles[0].role = "agent";
    tables.profiles[0].permissions = { inbox: false };
    const { notifyInboundMessage } = await load();
    await notifyInboundMessage({ businessId: BIZ, conversationId: CONV, contactName: "Amina", text: "Hi" });
    expect(sent.map((s) => s.endpoint)).toEqual(["https://push.example/s2"]);
  });

  it("removes subscriptions the push service reports as gone", async () => {
    tables.conversations[0].ai_enabled = false;
    tables.push_subscriptions = [sub("gone-1", "u-human", "needs_human", { endpoint: "https://push.example/gone" })];
    const { notifyInboundMessage } = await load();
    await notifyInboundMessage({ businessId: BIZ, conversationId: CONV, contactName: "Amina", text: "Hi" });
    expect(deleted.flat()).toContain("gone-1");
  });

  it("does nothing when VAPID keys are missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "");
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    vi.resetModules();
    const { notifyInboundMessage } = await import("./send");
    await notifyInboundMessage({ businessId: BIZ, conversationId: CONV, contactName: "Amina", text: "Hi" });
    expect(sent).toHaveLength(0);
  });
});

describe("notifyHandoff", () => {
  it("alerts both modes", async () => {
    const { notifyHandoff } = await load();
    await notifyHandoff({ businessId: BIZ, conversationId: CONV, contactName: "Amina" });
    expect(sent).toHaveLength(2);
    expect(sent[0].payload.title).toBe("A customer needs you");
  });
});
