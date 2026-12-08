import { describe, expect, it } from "vitest";
import { resolvePath } from "@/lib/processors/document/epub";

describe("epub paths", () => {
  it("resolves relative to the containing file", () => {
    expect(resolvePath("OEBPS/content.opf", "text/ch1.xhtml")).toBe("OEBPS/text/ch1.xhtml");
    expect(resolvePath("OEBPS/text/ch1.xhtml", "../images/a%20b.png")).toBe("OEBPS/images/a b.png");
    expect(resolvePath("OEBPS/text/ch1.xhtml", "ch2.xhtml#sec")).toBe("OEBPS/text/ch2.xhtml");
    expect(resolvePath("a.opf", "../../../etc/passwd")).toBe("etc/passwd");
  });
});
