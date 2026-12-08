import { describe, expect, it } from "vitest";
import { cellToString, colToIndex, indexToCol, readXlsx, safeSheetName, writeXlsx } from "@/lib/processors/data/xlsx";

describe("xlsx", () => {
  it("converts column letters", () => {
    expect(colToIndex("A1")).toBe(0);
    expect(colToIndex("AA10")).toBe(26);
    expect(indexToCol(0)).toBe("A");
    expect(indexToCol(27)).toBe("AB");
    expect(indexToCol(16383)).toBe("XFD");
  });
  it("round-trips values", () => {
    const d = new Date(Date.UTC(2024, 1, 29));
    const bytes = writeXlsx([{ name: "Data/1", rows: [["name", "n", "ok", "when"], ["<Ann & co>", 3.5, true, d], [null, -2, false, null]] }, { name: "data/1", rows: [["x"]] }]);
    const sheets = readXlsx(bytes);
    expect(sheets.map((s) => s.name)).toEqual(["Data 1", "data 1 (2)"]);
    expect(sheets[0].rows[1][0]).toBe("<Ann & co>");
    expect(sheets[0].rows[1][1]).toBe(3.5);
    expect(sheets[0].rows[1][2]).toBe(true);
    expect(cellToString(sheets[0].rows[1][3])).toBe("2024-02-29");
    expect(sheets[0].rows[2]).toEqual([null, -2, false]);
  });
  it("sanitises sheet names", () => {
    const u = new Set<string>();
    expect(safeSheetName("a".repeat(40), u)).toHaveLength(31);
    expect(safeSheetName("", u)).toBe("Sheet");
  });
  it("rejects non-workbooks", () => {
    expect(() => readXlsx(new Uint8Array([80, 75, 5, 6, ...new Array(18).fill(0)]))).toThrow();
  });
});
