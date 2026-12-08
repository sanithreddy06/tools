import { describe, expect, it } from "vitest";
import { diffJson } from "@/lib/processors/data/json-diff";

describe("diffJson", () => {
  it("finds added, removed, changed and type changes", () => {
    const d = diffJson({ a: 1, b: { c: [1, 2] }, "x y": true, t: "1" }, { a: 2, b: { c: [1, 2, 3] }, n: null, t: 1 });
    expect(d).toEqual([
      { path: "$.a", kind: "changed", before: 1, after: 2 },
      { path: "$.b.c[2]", kind: "added", after: 3 },
      { path: '$["x y"]', kind: "removed", before: true },
      { path: "$.t", kind: "type", before: "1", after: 1 },
      { path: "$.n", kind: "added", after: null },
    ]);
  });
  it("supports options", () => {
    expect(diffJson([1, { a: 1, b: 2 }], [{ b: 2, a: 1 }, 1], { ignoreOrder: true })).toEqual([]);
    expect(diffJson({ v: 1.0001 }, { v: 1.0002 }, { numericTolerance: 0.001 })).toEqual([]);
    expect(diffJson({ s: "A", id: 1 }, { s: "a", id: 2 }, { ignoreCase: true, ignoreKeys: ["id"] })).toEqual([]);
    expect(diffJson([1, 1], [1], { ignoreOrder: true })).toEqual([{ path: "$[*]", kind: "removed", before: 1 }]);
  });
});
