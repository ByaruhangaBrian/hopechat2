import { describe, expect, it } from "vitest";
import { healthScore } from "./health-score";

const now = Date.parse("2026-12-11T12:00:00Z");
const daysAgo = (n: number) => new Date(now - n * 86_400_000).toISOString();

describe("healthScore", () => {
  it("scores an active, connected, funded business as healthy", () => {
    const r = healthScore(
      { status: "active", credits_remaining: 900, whatsapp_connected: true, active_conversations_14d: 40, last_activity_at: daysAgo(1) },
      now,
    );
    expect(r.score).toBe(100);
    expect(r.label).toBe("Healthy");
    expect(r.reasons).toEqual([]);
  });

  it("flags an idle, unconnected business as at risk with reasons", () => {
    const r = healthScore(
      { status: "trialing", credits_remaining: 0, whatsapp_connected: false, active_conversations_14d: 0, last_activity_at: null },
      now,
    );
    expect(r.label).toBe("At risk");
    expect(r.reasons).toContain("WhatsApp not connected");
    expect(r.reasons).toContain("No conversations yet");
    expect(r.reasons).toContain("Out of credits");
  });

  it("caps canceled businesses", () => {
    const r = healthScore(
      { status: "canceled", credits_remaining: 900, whatsapp_connected: true, active_conversations_14d: 40, last_activity_at: daysAgo(1) },
      now,
    );
    expect(r.score).toBeLessThanOrEqual(10);
  });
});
