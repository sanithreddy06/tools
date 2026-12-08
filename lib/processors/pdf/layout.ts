import { pdfLib, savePdf, PAGE_SIZES, PT_PER_MM } from "./core";
import type { Table } from "@/lib/processors/data/csv";

/**
 * Text and table PDF generation with the 14 standard PDF fonts.
 * Standard fonts only cover WinAnsi (Western European) characters, so callers
 * must check `unsupportedChars` and offer the browser print route otherwise.
 */
const EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
export function isWinAnsi(ch: string): boolean {
  const c = ch.codePointAt(0)!;
  return (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || EXTRA.includes(ch);
}
export function unsupportedChars(text: string): string[] {
  const bad = new Set<string>();
  for (const ch of text) if (ch !== "\n" && ch !== "\r" && ch !== "\t" && !isWinAnsi(ch)) { bad.add(ch); if (bad.size > 20) break; }
  return [...bad];
}
const clean = (s: string) => Array.from(s.replace(/\t/g, "    "), (ch) => (isWinAnsi(ch) ? ch : "?")).join("");

export interface PageOpts { pageSize?: string; landscape?: boolean; marginMm?: number; fontSize?: number; title?: string; pageNumbers?: boolean }
type Font = { widthOfTextAtSize(t: string, s: number): number };

/** Greedy word wrap that also breaks words longer than the line. */
export function wrapLine(text: string, font: Font, size: number, width: number): string[] {
  if (!text) return [""];
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/(\s+)/)) {
    if (!word) continue;
    const trial = line + word;
    if (font.widthOfTextAtSize(trial, size) <= width) { line = trial; continue; }
    if (line.trim()) out.push(line.trimEnd());
    line = word.trimStart();
    while (font.widthOfTextAtSize(line, size) > width && line.length > 1) {
      let n = line.length - 1;
      while (n > 1 && font.widthOfTextAtSize(line.slice(0, n), size) > width) n--;
      out.push(line.slice(0, n));
      line = line.slice(n);
    }
  }
  out.push(line.trimEnd());
  return out;
}

async function setup(o: PageOpts) {
  const lib = await pdfLib();
  const doc = await lib.PDFDocument.create();
  let [w, h] = PAGE_SIZES[o.pageSize ?? "A4"] ?? PAGE_SIZES.A4;
  if (o.landscape) [w, h] = [h, w];
  const m = (o.marginMm ?? 18) * PT_PER_MM;
  if (o.title) doc.setTitle(clean(o.title));
  doc.setProducer("Saisanith Tools (in-browser)");
  doc.setCreator("Saisanith Tools");
  return { lib, doc, w, h, m };
}

function numberPages(doc: import("@cantoo/pdf-lib").PDFDocument, font: import("@cantoo/pdf-lib").PDFFont, m: number, color: import("@cantoo/pdf-lib").RGB) {
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const t = `${i + 1} / ${pages.length}`;
    p.drawText(t, { x: p.getWidth() / 2 - font.widthOfTextAtSize(t, 8) / 2, y: m / 2 - 3, size: 8, font, color });
  });
}

export async function textToPdf(text: string, o: PageOpts & { mono?: boolean; lineHeight?: number }): Promise<Blob> {
  const { lib, doc, w, h, m } = await setup(o);
  const font = await doc.embedFont(o.mono ? lib.StandardFonts.Courier : lib.StandardFonts.Helvetica);
  const bold = await doc.embedFont(o.mono ? lib.StandardFonts.CourierBold : lib.StandardFonts.HelveticaBold);
  const size = o.fontSize ?? 11, lh = size * (o.lineHeight ?? 1.4), width = w - 2 * m;
  let page = doc.addPage([w, h]), y = h - m;
  const ink = lib.rgb(0.1, 0.1, 0.1);
  const newPage = () => { page = doc.addPage([w, h]); y = h - m; };
  if (o.title) {
    for (const l of wrapLine(clean(o.title), bold, size * 1.6, width)) { page.drawText(l, { x: m, y: y - size * 1.6, size: size * 1.6, font: bold, color: ink }); y -= size * 2.1; }
    y -= size * 0.6;
  }
  for (const para of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (para.includes("\f")) { newPage(); continue; }
    for (const l of wrapLine(clean(para), font, size, width)) {
      if (y - lh < m) newPage();
      y -= lh;
      if (l) page.drawText(l, { x: m, y: y + (lh - size) / 2, size, font, color: ink });
    }
  }
  if (o.pageNumbers) numberPages(doc, font, m, lib.rgb(0.45, 0.45, 0.45));
  return savePdf(doc);
}

export async function tableToPdf(t: Table, o: PageOpts & { zebra?: boolean; repeatHeader?: boolean }): Promise<Blob> {
  const { lib, doc, w, h, m } = await setup(o);
  const font = await doc.embedFont(lib.StandardFonts.Helvetica);
  const bold = await doc.embedFont(lib.StandardFonts.HelveticaBold);
  const width = w - 2 * m, pad = 3;
  const cols = t.headers.length;
  if (!cols) throw new Error("The table has no columns.");
  let size = o.fontSize ?? 9;
  // Column widths from a sample of content, then clamp so every column gets a share.
  const sample = t.rows.slice(0, 500);
  const natural = t.headers.map((hd, c) => Math.max(bold.widthOfTextAtSize(clean(hd), size), ...sample.map((r) => font.widthOfTextAtSize(clean((r[c] ?? "").slice(0, 80)), size))) + pad * 2);
  const total = natural.reduce((a, b) => a + b, 0);
  if (total > width) size = Math.max(6, size * Math.max(0.65, width / total));
  const scaled = natural.map((n) => n * (size / (o.fontSize ?? 9)));
  const minW = Math.min(width / cols, 40);
  let widths = scaled.map((n) => Math.max(minW, n));
  const sum = widths.reduce((a, b) => a + b, 0);
  widths = widths.map((x) => (x / sum) * width);
  const lh = size * 1.3;
  const ink = lib.rgb(0.1, 0.1, 0.1), rule = lib.rgb(0.8, 0.8, 0.8), shade = lib.rgb(0.95, 0.95, 0.95), head = lib.rgb(0.88, 0.9, 0.89);
  let page = doc.addPage([w, h]), y = h - m;
  if (o.title) { page.drawText(clean(o.title).slice(0, 200), { x: m, y: y - 14, size: 14, font: bold, color: ink }); y -= 24; }
  const drawRow = (cells: string[], f: typeof font, bg: ReturnType<typeof lib.rgb> | null) => {
    const wrapped = cells.map((c, i) => wrapLine(clean(c ?? ""), f, size, widths[i] - pad * 2).slice(0, 30));
    const rh = Math.max(...wrapped.map((l) => l.length)) * lh + pad * 2;
    return { rh, draw: (yy: number) => {
      if (bg) page.drawRectangle({ x: m, y: yy - rh, width, height: rh, color: bg });
      let x = m;
      wrapped.forEach((lines, i) => {
        lines.forEach((l, k) => l && page.drawText(l, { x: x + pad, y: yy - pad - (k + 1) * lh + (lh - size) / 2 + 1, size, font: f, color: ink }));
        x += widths[i];
      });
      page.drawLine({ start: { x: m, y: yy - rh }, end: { x: m + width, y: yy - rh }, thickness: 0.5, color: rule });
    } };
  };
  const header = () => { const r = drawRow(t.headers, bold, head); r.draw(y); y -= r.rh; };
  header();
  t.rows.forEach((row, i) => {
    const r = drawRow(row, font, o.zebra && i % 2 ? shade : null);
    if (y - r.rh < m) { page = doc.addPage([w, h]); y = h - m; if (o.repeatHeader !== false) header(); }
    r.draw(y); y -= r.rh;
  });
  if (o.pageNumbers) numberPages(doc, font, m, lib.rgb(0.45, 0.45, 0.45));
  return savePdf(doc);
}
