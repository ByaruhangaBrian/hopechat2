import { describe, expect, it } from "vitest";
import { currentMrr, monthlyChurn, monthlyRevenue, type SubRow } from "./revenue-metrics";

const now = new Date("2026-12-11T12:00:00Z");

describe("monthlyRevenue", () => {
  it("sums successful payments into calendar months", () => {
    const points = monthlyRevenue(
      [
        { amount_ugx: 50000, status: "successful", timestamp: "2026-12-02T10:00:00Z" },
        { amount_ugx: 20000, status: "success", timestamp: "2026-12-05T10:00:00Z" },
        { amount_ugx: 99999, status: "failed", timestamp: "2026-12-05T10:00:00Z" },
        { amount_ugx: 10000, status: "successful", timestamp: "2026-11-30T10:00:00Z" },
      ],
      3,
      now,
    );
    expect(points.map((p) => p.key)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(points.map((p) => p.value)).toEqual([0, 10000, 70000]);
  });
});

describe("currentMrr", () => {
  it("spreads active subscriptions over their period", () => {
    const subs: SubRow[] = [
      { business_id: "a", amount_ugx: 120000, period_months: 12, starts_on: "2026-06-01", expires_on: "2027-06-01", grace_ends_on: "2027-06-08" },
      { business_id: "b", amount_ugx: 30000, period_months: 1, starts_on: "2026-12-01", expires_on: "2027-01-01", grace_ends_on: "2027-01-08" },
      { business_id: "c", amount_ugx: 30000, period_months: 1, starts_on: "2026-10-01", expires_on: "2026-11-01", grace_ends_on: "2026-11-08" },
    ];
    expect(currentMrr(subs, now)).toBe(40000);
  });
});

describe("monthlyChurn", () => {
  it("counts lapses without renewal and ignores renewed businesses", () => {
    const subs: SubRow[] = [
      // churned in November
      { business_id: "a", amount_ugx: 1, period_months: 1, starts_on: "2026-10-01", expires_on: "2026-11-01", grace_ends_on: "2026-11-08" },
      // renewed right after grace, so not churned
      { business_id: "b", amount_ugx: 1, period_months: 1, starts_on: "2026-10-01", expires_on: "2026-11-01", grace_ends_on: "2026-11-08" },
      { business_id: "b", amount_ugx: 1, period_months: 1, starts_on: "2026-11-05", expires_on: "2026-12-05", grace_ends_on: "2026-12-12" },
    ];
    const nov = monthlyChurn(subs, 2, now).find((p) => p.key === "2026-11");
    expect(nov).toMatchObject({ active: 2, churned: 1, rate: 0.5 });
  });
});
