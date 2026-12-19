import { describe, it, expect } from "vitest";
import { toCsv } from "@/lib/csv";

// Helper: the CSV text of one data row (row 2, after the header)
function rowOf(cells: Parameters<typeof toCsv>[1][number]) {
  return toCsv(["x"], [cells]).split("\r\n")[1];
}

describe("CSV export (lib/csv.ts)", () => {
  it("puts the header first and separates rows with a line break", () => {
    expect(toCsv(["Code", "Age"], [["S-001", 34], ["S-002", 51]])).toBe(
      '"Code","Age"\r\n"S-001",34\r\n"S-002",51'
    );
  });

  it("keeps a comma inside one cell (doesn't split it into two columns)", () => {
    expect(rowOf(["Pune, India"])).toBe('"Pune, India"');
  });

  it("doubles quote marks inside a cell", () => {
    expect(rowOf(['Patient said "dizzy"'])).toBe('"Patient said ""dizzy"""');
  });

  it("SECURITY: makes formulas harmless (CSV injection)", () => {
    expect(rowOf(['=HYPERLINK("http://evil.example","Click")'])).toBe(
      '"\'=HYPERLINK(""http://evil.example"",""Click"")"'
    );
    for (const attack of ["=1+1", "+91 cmd", "-2+3", "@SUM(A1:A9)", "\tTAB", "\rRET"]) {
      expect(rowOf([attack]).startsWith("\"'")).toBe(true);
    }
  });

  it("leaves normal text alone", () => {
    expect(rowOf(["Headache"])).toBe('"Headache"');
  });

  it("writes real numbers as numbers (even negative ones)", () => {
    expect(rowOf([-5])).toBe("-5");
    expect(rowOf([42])).toBe("42");
  });

  it("writes empty cells for missing values", () => {
    expect(toCsv(["a", "b"], [[null, undefined]]).split("\r\n")[1]).toBe(",");
  });

  it("writes dates as YYYY-MM-DD", () => {
    expect(rowOf([new Date("2026-12-20T10:00:00Z")])).toBe('"2026-12-20"');
  });
});