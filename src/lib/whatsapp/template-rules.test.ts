import { describe, expect, it } from "vitest";
import { checkTemplate, fillSamples, findVariables, nextVariable, toMetaComponents, toTemplateName, type TemplateDraft } from "./template-rules";

const base: TemplateDraft = {
  name: "fees_reminder",
  language: "en_US",
  category: "Utility",
  body: "Hello {{1}}, the school fees balance for this term is {{2}}. Thank you.",
  samples: ["Sarah", "UGX 450,000"],
};

describe("template-rules", () => {
  it("formats names the way Meta accepts", () => {
    expect(toTemplateName("Order Confirmation!")).toBe("order_confirmation");
    expect(toTemplateName("  Fées  Réminder 2 ")).toBe("fees_reminder_2");
    expect(toTemplateName("__a--b__")).toBe("a_b");
  });

  it("finds variables and the next number", () => {
    expect(findVariables("Hi {{1}}, {{ 2 }} and {{1}}")).toEqual([1, 2]);
    expect(nextVariable("no blanks")).toBe(1);
    expect(nextVariable("Hi {{1}} and {{2}} ok")).toBe(3);
    expect(fillSamples(base.body, base.samples)).toContain("Hello Sarah");
  });

  it("accepts a well-formed template", () => {
    expect(checkTemplate(base)).toEqual([]);
  });

  it("explains the common rejection reasons", () => {
    const p = (patch: Partial<TemplateDraft>) => checkTemplate({ ...base, ...patch }).join(" ");
    expect(p({ name: "Fees Reminder" })).toContain("lowercase");
    expect(p({ body: "{{1}} your balance is due soon, please pay today." })).toContain("start or end");
    expect(p({ body: "Hello {{1}} {{2}}, your balance is due soon please." })).toContain("next to each other");
    expect(p({ body: "Hello {{1}}, the balance for this term is {{3}} today." })).toContain("in order");
    expect(p({ samples: ["Sarah", ""] })).toContain("example for blank {{2}}");
    expect(p({ body: "Hi {{1}} x {{2}} y" })).toContain("Too many blanks");
    expect(p({ footer: "Reply {{1}} to stop" })).toContain("footer");
  });

  it("builds Meta components with examples", () => {
    const c = toMetaComponents({ ...base, headerText: "Fees", footer: "Hope School" });
    expect(c[0]).toEqual({ type: "HEADER", format: "TEXT", text: "Fees" });
    expect(c[1]).toMatchObject({ type: "BODY", example: { body_text: [["Sarah", "UGX 450,000"]] } });
    expect(c[2]).toEqual({ type: "FOOTER", text: "Hope School" });
    expect(toMetaComponents({ ...base, body: "No blanks here at all.", samples: [] })[0]).toEqual({ type: "BODY", text: "No blanks here at all." });
  });
});
