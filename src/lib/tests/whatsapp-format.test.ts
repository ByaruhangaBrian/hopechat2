import { describe, expect, it } from "vitest";
import { formatQuestionForWhatsApp } from "./whatsapp-format";

const opts = (...labels: string[]) => labels.map((label, i) => ({ key: String.fromCharCode(65 + i), label }));

describe("formatQuestionForWhatsApp", () => {
  it("lists answers in the body with Option A/B/C buttons", () => {
    const f = formatQuestionForWhatsApp("2 + 2 = ?", opts("3", "4", "5"));
    expect(f.kind).toBe("buttons");
    expect(f.lettered).toBe(true);
    expect(f.body).toBe("2 + 2 = ?\n\nA) 3\nB) 4\nC) 5");
    expect(f.items.map((i) => i.label)).toEqual(["Option A", "Option B", "Option C"]);
    expect(f.items.map((i) => i.key)).toEqual(["A", "B", "C"]);
    expect(f.warnings).toEqual([]);
  });

  it("adds a question counter when given a position", () => {
    const f = formatQuestionForWhatsApp("2 + 2 = ?", opts("3", "4"), { index: 0, total: 10 });
    expect(f.body.startsWith("*Question 1 of 10*\n\n2 + 2 = ?")).toBe(true);
  });

  it("uses a list for more than three answers", () => {
    const f = formatQuestionForWhatsApp("Pick one", opts("a", "b", "c", "d"));
    expect(f.kind).toBe("list");
    expect(f.items.map((i) => i.label)).toEqual(["Option A", "Option B", "Option C", "Option D"]);
  });

  it("keeps long answers whole in the body", () => {
    const f = formatQuestionForWhatsApp("What does photosynthesis make?", opts("Glucose and oxygen gas", "Water", "Salt"));
    expect(f.body).toContain("A) Glucose and oxygen gas");
    expect(f.body).toContain("C) Salt");
    expect(f.items.map((i) => i.label)).toEqual(["Option A", "Option B", "Option C"]);
  });

  it("warns and trims beyond ten answers", () => {
    const f = formatQuestionForWhatsApp("Q", opts(...Array.from({ length: 12 }, (_, i) => `o${i}`)));
    expect(f.items).toHaveLength(10);
    expect(f.warnings.length).toBe(1);
  });

  it("warns when the body is too long", () => {
    const f = formatQuestionForWhatsApp("x".repeat(1100), opts("a", "b"));
    expect(f.body.length).toBe(1024);
    expect(f.warnings.length).toBe(1);
  });

  it("ignores blank options", () => {
    const f = formatQuestionForWhatsApp("Q", [{ key: "A", label: "yes" }, { key: "B", label: " " }, { key: "", label: "x" }]);
    expect(f.items).toHaveLength(1);
  });
});
