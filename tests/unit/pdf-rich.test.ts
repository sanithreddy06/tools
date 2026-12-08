import { describe, expect, it } from "vitest";
import { PDFDocument } from "@cantoo/pdf-lib";
import { richToPdf, type Block } from "@/lib/processors/pdf/rich";

describe("rich PDF", () => {
  it("renders every block type across pages", async () => {
    const para: Block = { type: "para", runs: [{ text: "Normal ", style: "r" }, { text: "bold ", style: "b" }, { text: "link", style: "r", link: "https://example.com" }, { text: " " + "word ".repeat(80), style: "i" }] };
    const blocks: Block[] = [
      { type: "heading", level: 1, runs: [{ text: "Title", style: "b" }] },
      ...Array.from({ length: 15 }, () => para),
      { type: "item", depth: 0, marker: "•", runs: [{ text: "item", style: "r" }] },
      { type: "item", depth: 1, marker: "1.", runs: [{ text: "x".repeat(400), style: "r" }] },
      { type: "quote", runs: [{ text: "quoted text", style: "i" }] },
      { type: "code", text: "const a = 1;\n" + "y".repeat(300) },
      { type: "rule" },
      { type: "row", header: true, cells: ["A", "B", "C"] },
      { type: "row", header: false, cells: ["1", "two words", "3"] },
    ];
    const blob = await richToPdf(blocks, { title: "T", pageNumbers: true });
    const doc = await PDFDocument.load(await blob.arrayBuffer());
    expect(doc.getPageCount()).toBeGreaterThan(1);
    expect(doc.getTitle()).toBe("T");
  });
});
