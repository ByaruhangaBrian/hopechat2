import { describe, expect, it } from "vitest";
import { generateCsvTemplate, parseImportCsv } from "./csv";

describe("parseImportCsv", () => {
  it("reads the new template, explanation included", () => {
    const rows = parseImportCsv(generateCsvTemplate());
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ question: "What is 2 + 2?", correct_answer: "C", points: 1, explanation: "Two plus two makes four." });
    expect(rows[0].options).toHaveLength(4);
    expect(rows[2].explanation).toBe("");
  });

  it("still reads old files without an explanation column", () => {
    const rows = parseImportCsv(`question,option_a,option_b,option_c,option_d,correct_option,points
"2 + 2?","1","2","4","6","C","2"`);
    expect(rows[0]).toMatchObject({ correct_answer: "C", points: 2, explanation: "" });
    expect(rows[0].options.map((o) => o.label)).toEqual(["1", "2", "4", "6"]);
  });

  it("finds the explanation column anywhere by its header", () => {
    const rows = parseImportCsv(`Question,Why,Option A,Option B,Correct,Points
"Sky colour?","Light scatters","Blue","Green","A","1"`);
    expect(rows[0]).toMatchObject({ explanation: "Light scatters", correct_answer: "A" });
    expect(rows[0].options.map((o) => o.label)).toEqual(["Blue", "Green"]);
  });

  it("keeps commas inside quoted explanations", () => {
    const rows = parseImportCsv(`question,option_a,option_b,correct_option,points,explanation
"Q","x","y","B","1","Because, in short, y."`);
    expect(rows[0].explanation).toBe("Because, in short, y.");
  });
});
