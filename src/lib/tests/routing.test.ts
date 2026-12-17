import { describe, expect, it } from "vitest";
import { reachableOptions, routeMatches } from "./routing";

const live: Record<string, string>[] = [
  { class: "S4", subject: "MATH" },
  { class: "S6", subject: "English" },
  { subject: "Physics" }, // any class
];

describe("routeMatches", () => {
  it("needs every rule to match, ignoring case and spaces", () => {
    expect(routeMatches({ class: "S4", subject: "MATH" }, { class: " s4", subject: "math" })).toBe(true);
    expect(routeMatches({ class: "S4", subject: "MATH" }, { class: "S6", subject: "MATH" })).toBe(false);
  });
  it("never matches empty rules", () => {
    expect(routeMatches({}, { class: "S4" })).toBe(false);
    expect(routeMatches(null, { class: "S4" })).toBe(false);
  });
});

describe("reachableOptions", () => {
  it("keeps only classes with a live test (any-class tests keep every class)", () => {
    expect(reachableOptions("class", ["S4", "S6", "S2"], {}, [live[0], live[1]])).toEqual(["S4", "S6"]);
    expect(reachableOptions("class", ["S4", "S6", "S2"], {}, live)).toEqual(["S4", "S6", "S2"]);
  });
  it("filters subjects by the class already chosen", () => {
    expect(reachableOptions("subject", ["MATH", "ENGLISH", "PHYSICS"], { class: "S4" }, live)).toEqual(["MATH", "PHYSICS"]);
    expect(reachableOptions("subject", ["MATH", "ENGLISH"], { class: "S6" }, [live[0], live[1]])).toEqual(["ENGLISH"]);
  });
  it("returns nothing when no test is live", () => {
    expect(reachableOptions("class", ["S4", "S6"], {}, [])).toEqual([]);
    expect(reachableOptions("class", ["S4", "S6"], {}, [null, {}])).toEqual([]);
  });
});
