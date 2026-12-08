import type { PDFDocument } from "@cantoo/pdf-lib";
import { pdfLib, PAGE_SIZES, PT_PER_MM } from "./core";

export function nameSize(w: number, h: number): string {
  const [a, b] = w < h ? [w, h] : [h, w];
  for (const [k, [x, y]] of Object.entries(PAGE_SIZES)) if (Math.abs(a - x) < 3 && Math.abs(b - y) < 3) return `${k} ${w > h ? "landscape" : "portrait"}`;
  return "Custom";
}
export const mm = (pt: number) => Math.round((pt / PT_PER_MM) * 10) / 10;

export interface SizeBreakdown { category: string; bytes: number; count: number }
export async function sizeBreakdown(doc: PDFDocument): Promise<{ rows: SizeBreakdown[]; images: { w: number; h: number; bytes: number; filter: string }[] }> {
  const { PDFName, PDFRawStream } = await pdfLib();
  const numOf = (v: unknown) => (v && typeof (v as { asNumber?: () => number }).asNumber === "function" ? (v as { asNumber: () => number }).asNumber() : 0);
  const cats = new Map<string, SizeBreakdown>();
  const images: { w: number; h: number; bytes: number; filter: string }[] = [];
  const add = (c: string, b: number) => { const x = cats.get(c) ?? { category: c, bytes: 0, count: 0 }; x.bytes += b; x.count++; cats.set(c, x); };
  const fontStreams = new Set<unknown>();
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    const o = obj as unknown as { dict?: { get: (n: unknown) => unknown } };
    const d = o.dict;
    if (d) {
      const fd = d.get(PDFName.of("FontFile")) ?? d.get(PDFName.of("FontFile2")) ?? d.get(PDFName.of("FontFile3"));
      if (fd) fontStreams.add(String(fd));
    }
    const fdAsDict = obj as unknown as { get?: (n: unknown) => unknown };
    if (!(obj instanceof PDFRawStream) && fdAsDict.get) {
      for (const k of ["FontFile", "FontFile2", "FontFile3"]) { const ref = fdAsDict.get(PDFName.of(k)); if (ref) fontStreams.add(String(ref)); }
    }
  }
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) { add("Other objects (dictionaries)", 40); continue; }
    const d = obj.dict;
    const bytes = obj.getContentsSize();
    const sub = d.get(PDFName.of("Subtype"))?.toString();
    const type = d.get(PDFName.of("Type"))?.toString();
    if (sub === "/Image") {
      add("Images", bytes);
      const w = numOf(d.get(PDFName.of("Width")));
      const h = numOf(d.get(PDFName.of("Height")));
      images.push({ w, h, bytes, filter: d.get(PDFName.of("Filter"))?.toString() ?? "none" });
    } else if (fontStreams.has(String(ref)) || d.get(PDFName.of("Length1")) || sub === "/Type1C" || sub === "/CIDFontType0C" || sub === "/OpenType") add("Embedded fonts", bytes);
    else if (type === "/Metadata") add("XMP metadata", bytes);
    else if (type === "/ObjStm") add("Object streams", bytes);
    else if (type === "/XRef") add("Cross-reference", bytes);
    else if (sub === "/Form") add("Form XObjects", bytes);
    else if (type === "/EmbeddedFile") add("Attachments", bytes);
    else add("Page content & other streams", bytes);
  }
  return { rows: [...cats.values()].sort((a, b) => b.bytes - a.bytes), images: images.sort((a, b) => b.bytes - a.bytes) };
}
