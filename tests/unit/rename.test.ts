import { describe, expect, it } from "vitest";
import { computeNames, DEFAULT_RULE } from "@/lib/processors/files/rename";

const files = [{ name: "IMG_001.JPG", lastModified: Date.UTC(2024, 0, 5, 10) }, { name: "IMG_002.JPG", lastModified: 0 }, { name: "notes", lastModified: 0 }];

describe("batch rename", () => {
  it("numbers with padding and keeps extensions", () => {
    expect(computeNames(files, { ...DEFAULT_RULE, pattern: "trip-{n}", extCase: "lower" })).toEqual(["trip-01.jpg", "trip-02.jpg", "trip-03"]);
  });
  it("find/replace and case", () => {
    expect(computeNames(files, { ...DEFAULT_RULE, find: "img_", replace: "Photo ", case: "kebab" })).toEqual(["photo-001.JPG", "photo-002.JPG", "notes"]);
    expect(computeNames(files, { ...DEFAULT_RULE, find: "\\d+", replace: "x", regex: true })).toEqual(["IMG_x.JPG", "IMG_x (2).JPG", "notes"]);
  });
  it("sanitises unsafe names", () => {
    expect(computeNames([{ name: "a.txt", lastModified: 0 }], { ...DEFAULT_RULE, pattern: "../../etc/{name}" })[0]).not.toContain("/");
  });
});
