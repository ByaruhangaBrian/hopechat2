import { describe, expect, it } from "vitest";
import { describeMatch, findHeader, matchRows, normalizeCell, phonesMatch, rowsToRecords } from "./sheet-match";

const header = ["Student ID", "Name", "Parent Phone", "Maths"];
const rows = [
  ["1002", "Amina", "0772 123456", "78"],
  ["1021", "Brian", "+256 701 999888", "64"],
  ["2100", "Carol", "256772123456", "81"],
  ["3001.0", "Dan", "", "55"],
];

describe("sheet-match", () => {
  it("normalizes cells, phones and headers", () => {
    expect(normalizeCell("  3001.0 ")).toBe("3001");
    expect(normalizeCell("Hello   World")).toBe("hello world");
    expect(phonesMatch("0772123456", "+256 772 123 456")).toBe(true);
    expect(phonesMatch("256772123456", "0772123456")).toBe(true);
    expect(phonesMatch("0772123456", "0701999888")).toBe(false);
    expect(phonesMatch("", "")).toBe(false);
    expect(findHeader(header, " student id ")).toBe(0);
    expect(findHeader(header, "Missing")).toBe(-1);
  });

  it("exact matching stops fishing with short values", () => {
    expect(matchRows(header, rows, { query: "1", referenceColumn: "Student ID" })).toEqual({ status: "no_match", phoneChecked: false });
    const r = matchRows(header, rows, { query: " 1002 ", referenceColumn: "student id" });
    expect(r.status).toBe("ok");
    if (r.status === "ok") expect(r.rows[0][1]).toBe("Amina");
    expect(matchRows(header, rows, { query: "3001", referenceColumn: "Student ID" }).status).toBe("ok");
  });

  it("contains matching needs 3 characters and reports totals", () => {
    expect(matchRows(header, rows, { query: "10", referenceColumn: "Student ID", matchType: "contains" }).status).toBe("query_too_short");
    const r = matchRows(header, rows, { query: "100", referenceColumn: "Student ID", matchType: "contains", limit: 1 });
    expect(r).toMatchObject({ status: "ok", total: 2 }); // 1002 and 2100
    const all = matchRows(header, rows, { query: "an", matchType: "contains", limit: 1 });
    expect(all.status).toBe("query_too_short");
    const many = matchRows(header, rows, { query: "256", matchType: "contains", limit: 1 });
    expect(many).toMatchObject({ status: "ok", total: 2 });
    expect(describeMatch("Results", "256", header, many)).toContain("1 more matches not shown");
  });

  it("phone check only returns the sender's own rows", () => {
    const opts = { query: "1002", referenceColumn: "Student ID", phoneColumn: "Parent Phone" };
    expect(matchRows(header, rows, { ...opts, senderPhone: "+256772123456" }).status).toBe("ok");
    const other = matchRows(header, rows, { ...opts, senderPhone: "0701999888" });
    expect(other).toEqual({ status: "no_match", phoneChecked: true });
    expect(describeMatch("Results", "1002", header, other)).toContain("Do not say whether");
    expect(matchRows(header, rows, { ...opts, senderPhone: "" }).status).toBe("no_sender_phone");
  });

  it("reports missing columns and limits returned columns", () => {
    expect(matchRows(header, rows, { query: "1002", referenceColumn: "ID" })).toEqual({ status: "missing_column", column: "ID" });
    expect(rowsToRecords(header, [rows[0]], "name, maths")).toEqual([{ Name: "Amina", Maths: "78" }]);
  });
});
