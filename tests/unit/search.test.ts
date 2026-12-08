import { describe, expect, it } from "vitest";
import { TOOL_SUMMARIES } from "@/data/registry";
import { searchTools } from "@/lib/search";

const top = (q: string, n = 3) => searchTools(TOOL_SUMMARIES, q).slice(0, n).map((t) => t.slug);

describe("search", () => {
  it("finds jpg to pdf", () => expect(top("jpg to pdf")[0]).toBe("jpg-to-pdf"));
  it("finds compress photo", () => expect(top("compress photo")).toContain("compress-image"));
  it("finds remove metadata", () => expect(top("remove metadata", 4)).toContain("remove-exif"));
  it("finds json formatter", () => expect(top("json formatter")[0]).toBe("json-formatter"));
  it("handles colour/color spelling", () => expect(top("color picker", 4)).toContain("colour-picker"));
  it("finds by prefix while typing", () => expect(top("mer")).toContain("merge-pdf"));
  it("returns nothing for gibberish", () => expect(searchTools(TOOL_SUMMARIES, "qwzxv")).toEqual([]));
  it("returns nothing for empty query", () => expect(searchTools(TOOL_SUMMARIES, "  ")).toEqual([]));
});
