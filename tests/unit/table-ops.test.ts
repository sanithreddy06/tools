import { describe, expect, it } from "vitest";
import { cellNumber, cleanTable, columnStats, filterTable, findDuplicates, joinTables, sortTable, splitByRows, stackTables } from "@/lib/processors/data/table-ops";

const t = { headers: ["name", "age", "city"], rows: [["Ann", "30", "Pune"], ["bob", "4", "Delhi"], ["Ann", "30", "Pune"], ["Cy", "", "Goa"]] };

describe("table ops", () => {
  it("parses numbers", () => {
    expect(cellNumber("1,234.5")).toBe(1234.5);
    expect(cellNumber("₹ 20")).toBe(20);
    expect(cellNumber("12a")).toBeNull();
    expect(cellNumber("")).toBeNull();
  });
  it("sorts numerically with empties last", () => {
    expect(sortTable(t, [{ col: 1 }]).rows.map((r) => r[1])).toEqual(["4", "30", "30", ""]);
    expect(sortTable(t, [{ col: 1, desc: true }]).rows[0][1]).toBe("30");
  });
  it("finds duplicates", () => {
    const d = findDuplicates(t, null);
    expect(d.duplicates).toEqual([2]);
    expect(d.unique.rows).toHaveLength(3);
    expect(findDuplicates(t, [0], { ignoreCase: true }).duplicates).toEqual([2]);
  });
  it("filters", () => {
    expect(filterTable(t, [{ col: 1, op: "gt", value: "10" }]).rows).toHaveLength(2);
    expect(filterTable(t, [{ col: 0, op: "regex", value: "^b" }]).rows).toHaveLength(1);
    expect(filterTable(t, [{ col: 1, op: "empty", value: "" }, { col: 0, op: "equals", value: "bob" }], "any").rows).toHaveLength(2);
  });
  it("splits, stacks and joins", () => {
    expect(splitByRows(t, 3).map((x) => x.rows.length)).toEqual([3, 1]);
    expect(stackTables([t, { headers: ["city", "zip"], rows: [["X", "1"]] }]).headers).toEqual(["name", "age", "city", "zip"]);
    const j = joinTables(t, { headers: ["city", "state"], rows: [["Pune", "MH"]] }, 2, 0, "left");
    expect(j.headers).toEqual(["name", "age", "city", "state"]);
    expect(j.rows[0][3]).toBe("MH");
    expect(j.rows[1][3]).toBe("");
    expect(joinTables(t, { headers: ["city", "state"], rows: [["Pune", "MH"]] }, 2, 0, "inner").rows).toHaveLength(2);
  });
  it("cleans and computes stats", () => {
    const c = cleanTable({ headers: ["A b", "x"], rows: [["  a  ", ""], ["", ""]] }, { trim: true, dropEmptyRows: true, dropEmptyCols: true, normaliseHeaders: "snake" });
    expect(c.table).toEqual({ headers: ["a_b"], rows: [["a"]] });
    const s = columnStats(t)[1];
    expect(s).toMatchObject({ count: 3, empty: 1, distinct: 2, min: 4, max: 30, median: 30 });
  });
});
