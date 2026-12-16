import { describe, expect, it } from "vitest";
import { cellOf, readScreening, reroute, rulesFor, type ScreeningConfig, type ScreeningTestLike } from "./screening";

const entry = {
  id: "entry",
  is_entry: true,
  intro_fields: [
    { key: "which_class", label: "Which class?", type: "choice", options: ["S5", "S6"] },
    { key: "which_subject", label: "Which subject?", type: "choice", options: ["Maths", "Physics"] },
  ],
};

describe("screening", () => {
  it("reads the entry test and keeps its keys", () => {
    const s = readScreening([entry]);
    expect(s).toMatchObject({ entryId: "entry", classKey: "which_class", subjectKey: "which_subject", classType: "choice" });
    expect(s.classes).toEqual(["S5", "S6"]);
  });

  it("falls back to defaults when there is no entry test", () => {
    const s = readScreening([]);
    expect(s.entryId).toBeNull();
    expect(s.classKey).toBe("class");
  });

  it("finds a test's cell, case-insensitively", () => {
    const s = readScreening([entry]);
    expect(cellOf({ id: "t", route_rules: { which_class: "s6", which_subject: "maths" } }, s)).toEqual({ cls: "S6", subject: "Maths" });
    expect(cellOf({ id: "t", route_rules: { which_class: "S4", which_subject: "Maths" } }, s)).toBeNull();
    expect(cellOf({ id: "t", route_rules: null }, s)).toBeNull();
  });

  it("builds rules the runtime matches on", () => {
    const s = readScreening([entry]);
    expect(rulesFor(s, { cls: "S6", subject: "Maths" })).toEqual({ which_class: "S6", which_subject: "Maths" });
    expect(rulesFor(s, null)).toBeNull();
  });

  it("re-routes tests when options are removed or the class becomes typed", () => {
    const before = readScreening([entry]);
    const tests: ScreeningTestLike[] = [
      entry,
      { id: "a", route_rules: { which_class: "S6", which_subject: "Maths" } },
      { id: "b", route_rules: { which_class: "S5", which_subject: "Physics" } },
      { id: "c", route_rules: { other: "x" } },
    ];
    const dropped: ScreeningConfig = { ...before, classes: ["S6"] };
    expect(reroute(tests, before, dropped)).toEqual([{ id: "b", route_rules: null }]);

    const typed: ScreeningConfig = { ...before, classType: "text", classes: [] };
    expect(reroute(tests, before, typed)).toEqual([
      { id: "a", route_rules: { which_subject: "Maths" } },
      { id: "b", route_rules: { which_subject: "Physics" } },
    ]);
  });
});
