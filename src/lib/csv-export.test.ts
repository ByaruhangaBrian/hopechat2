import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv-export";

describe("csv", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(csvCell('Amina, "VIP"')).toBe('"Amina, ""VIP"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+256700")).toBe("'+256700");
  });

  it("renders empty values and rows", () => {
    expect(csvCell(null)).toBe("");
    expect(toCsv(["a", "b"], [[1, null]])).toBe("a,b\r\n1,");
  });
});
