import { describe, expect, it } from "vitest";
import { PDFDocument } from "@cantoo/pdf-lib";
import { tableToPdf, textToPdf, unsupportedChars, wrapLine } from "@/lib/processors/pdf/layout";

const mono = { widthOfTextAtSize: (t: string, s: number) => t.length * s * 0.6 };

describe("pdf layout", () => {
  it("detects characters outside WinAnsi", () => {
    expect(unsupportedChars("Café – “ok” €5")).toEqual([]);
    expect(unsupportedChars("నమస్తే hello 😀").length).toBeGreaterThan(1);
  });
  it("wraps words and breaks long words", () => {
    expect(wrapLine("aaa bbb ccc", mono, 10, 45)).toEqual(["aaa bbb", "ccc"]);
    expect(wrapLine("x".repeat(20), mono, 10, 30)).toEqual(["xxxxx", "xxxxx", "xxxxx", "xxxxx"]);
  });
  it("creates multi-page text and table PDFs", async () => {
    const text = await textToPdf(Array.from({ length: 200 }, (_, i) => `Line ${i}`).join("\n"), { title: "T", pageNumbers: true });
    expect((await PDFDocument.load(await text.arrayBuffer())).getPageCount()).toBeGreaterThan(2);
    const tbl = await tableToPdf({ headers: ["a", "b"], rows: Array.from({ length: 300 }, (_, i) => [String(i), "long ".repeat(i % 20)]) }, { landscape: true, zebra: true });
    const doc = await PDFDocument.load(await tbl.arrayBuffer());
    expect(doc.getPageCount()).toBeGreaterThan(3);
    expect(doc.getPage(0).getWidth()).toBeGreaterThan(doc.getPage(0).getHeight());
  });
});
