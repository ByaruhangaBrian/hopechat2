import { describe, expect, it } from "vitest";
import { formatQuestionForWhatsApp } from "./whatsapp-format";

const opts = (...labels: string[]) => labels.map((label, i) => ({ key: String.fromCharCode(65 + i), label }));

describe("formatQuestionForWhatsApp", () => {
  it("keeps short answers on the buttons", () => {
    const f = formatQuestionForWhatsApp("2 + 2 = ?", opts("3", "4", "5"));
    expect(f.kind).toBe("buttons");
    expect(f.lettered).toBe(false);
    expect(f.body).toBe("2 + 2 = ?");
    expect(f.items.map((i) => i.label)).toEqual(["3", "4", "5"]);
    expect(f.warnings).toEqual([]);
  });

  it("uses a list for more than three answers", () => {
    const f = formatQuestionForWhatsApp("Pick one", opts("a", "b", "c", "d"));
    expect(f.kind).toBe("list");
    expect(f.lettered).toBe(false);
  });

  it("moves long answers into the body and letters the buttons", () => {
    const f = formatQuestionForWhatsApp("What does photosynthesis make?", opts("Glucose and oxygen gas", "Water", "Salt"));
    expect(f.lettered).toBe(true);
    expect(f.body).toContain("A) Glucose and oxygen gas");
    expect(f.body).toContain("C) Salt");
    expect(f.items.map((i) => i.label)).toEqual(["A", "B", "C"]);
    expect(f.items.map((i) => i.key)).toEqual(["A", "B", "C"]);
  });

  it("allows 24 characters on list rows", () => {
    const f = formatQuestionForWhatsApp("Q", opts("exactly twenty-four char", "b", "c", "d"));
    expect("exactly twenty-four char".length).toBe(24);
    expect(f.lettered).toBe(false);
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
