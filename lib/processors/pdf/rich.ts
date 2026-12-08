import { pdfLib, savePdf, PAGE_SIZES, PT_PER_MM } from "./core";
import { isWinAnsi } from "./layout";

/** A simple rich-text document model that the PDF renderer understands. */
export type Style = "r" | "b" | "i" | "bi" | "m";
export interface Run { text: string; style: Style; link?: string }
export type Block =
  | { type: "heading"; level: number; runs: Run[] }
  | { type: "para"; runs: Run[] }
  | { type: "item"; depth: number; marker: string; runs: Run[] }
  | { type: "quote"; runs: Run[] }
  | { type: "code"; text: string }
  | { type: "rule" }
  | { type: "row"; cells: string[]; header: boolean };

export const runsText = (runs: Run[]) => runs.map((r) => r.text).join("");
const clean = (s: string) => Array.from(s.replace(/\t/g, "    "), (c) => (isWinAnsi(c) ? c : "?")).join("");

export interface RichOpts { pageSize?: string; landscape?: boolean; marginMm?: number; fontSize?: number; title?: string; pageNumbers?: boolean }

type PDFFont = import("@cantoo/pdf-lib").PDFFont;

/** Lays out rich blocks onto pages using the standard Helvetica/Courier families. */
export async function richToPdf(blocks: Block[], o: RichOpts = {}): Promise<Blob> {
  const lib = await pdfLib();
  const doc = await lib.PDFDocument.create();
  let [W, H] = PAGE_SIZES[o.pageSize ?? "A4"] ?? PAGE_SIZES.A4;
  if (o.landscape) [W, H] = [H, W];
  const M = (o.marginMm ?? 18) * PT_PER_MM, base = o.fontSize ?? 11;
  const SF = lib.StandardFonts;
  const fonts: Record<Style, PDFFont> = {
    r: await doc.embedFont(SF.Helvetica), b: await doc.embedFont(SF.HelveticaBold),
    i: await doc.embedFont(SF.HelveticaOblique), bi: await doc.embedFont(SF.HelveticaBoldOblique), m: await doc.embedFont(SF.Courier),
  };
  if (o.title) doc.setTitle(clean(o.title));
  doc.setCreator("Saisanith Tools");
  const ink = lib.rgb(0.1, 0.1, 0.1), muted = lib.rgb(0.4, 0.4, 0.4), line = lib.rgb(0.8, 0.8, 0.8), link = lib.rgb(0.05, 0.4, 0.35), codeBg = lib.rgb(0.95, 0.95, 0.95);
  let page = doc.addPage([W, H]), y = H - M;
  const ensure = (h: number) => { if (y - h < M) { page = doc.addPage([W, H]); y = H - M; } };

  /** Word-wraps styled runs into lines of [text, font, link?] pieces. */
  const wrapRuns = (runs: Run[], size: number, width: number, bold = false) => {
    type Piece = { t: string; f: PDFFont; link?: string };
    const lines: Piece[][] = [[]];
    let lw = 0;
    for (const r of runs) {
      const st: Style = bold ? (r.style === "i" || r.style === "bi" ? "bi" : r.style === "m" ? "m" : "b") : r.style;
      const f = fonts[st];
      for (const tok of clean(r.text).split(/(\s+)/)) {
        if (!tok) continue;
        const space = /^\s+$/.test(tok);
        const t = space ? " " : tok;
        let w = f.widthOfTextAtSize(t, size);
        if (space && lw === 0) continue;
        if (!space && lw + w > width && lw > 0) { lines.push([]); lw = 0; }
        let rest = t;
        while (!space && w > width && rest.length > 1) { // break very long words
          let n = rest.length - 1;
          while (n > 1 && f.widthOfTextAtSize(rest.slice(0, n), size) > width) n--;
          lines[lines.length - 1].push({ t: rest.slice(0, n), f, link: r.link }); lines.push([]);
          rest = rest.slice(n); w = f.widthOfTextAtSize(rest, size); lw = 0;
        }
        lines[lines.length - 1].push({ t: rest, f, link: r.link }); lw += w;
      }
    }
    return lines.map((l) => { while (l.length && l[l.length - 1].t === " ") l.pop(); return l; });
  };
  const drawLines = (lines: ReturnType<typeof wrapRuns>, x: number, size: number, lh: number, color = ink) => {
    for (const l of lines) {
      ensure(lh);
      y -= lh;
      let cx = x;
      for (const p of l) {
        page.drawText(p.t, { x: cx, y: y + (lh - size) / 2 + size * 0.1, size, font: p.f, color: p.link ? link : color });
        const w = p.f.widthOfTextAtSize(p.t, size);
        if (p.link) page.drawLine({ start: { x: cx, y: y + (lh - size) / 2 }, end: { x: cx + w, y: y + (lh - size) / 2 }, thickness: 0.4, color: link });
        cx += w;
      }
    }
  };

  const width = W - 2 * M;
  const HS = [0, 2, 1.6, 1.3, 1.15, 1, 0.95];
  let tableCols = 0;
  for (let bi = 0; bi < blocks.length; bi++) {
    const b = blocks[bi];
    if (b.type !== "row") tableCols = 0;
    switch (b.type) {
      case "heading": {
        const size = base * HS[Math.min(6, b.level)], lh = size * 1.25;
        const lines = wrapRuns(b.runs, size, width, true);
        ensure(lh * Math.min(lines.length, 2) + base * 3); // keep with next
        y -= size * 0.6;
        drawLines(lines, M, size, lh);
        if (b.level <= 2) { y -= 3; page.drawLine({ start: { x: M, y }, end: { x: M + width, y }, thickness: 0.5, color: line }); }
        y -= size * 0.35;
        break;
      }
      case "para": drawLines(wrapRuns(b.runs, base, width), M, base, base * 1.45); y -= base * 0.6; break;
      case "item": {
        const indent = 14 + b.depth * 16, lh = base * 1.4;
        const lines = wrapRuns(b.runs, base, width - indent);
        ensure(lh);
        page.drawText(clean(b.marker), { x: M + indent - 12, y: y - lh + (lh - base) / 2 + base * 0.1, size: base, font: fonts.r, color: ink });
        drawLines(lines, M + indent, base, lh);
        if (blocks[bi + 1]?.type !== "item") y -= base * 0.6;
        break;
      }
      case "quote": {
        const lh = base * 1.45, lines = wrapRuns(b.runs, base, width - 16), top = y;
        drawLines(lines, M + 14, base, lh, muted);
        page.drawRectangle({ x: M, y, width: 2.5, height: Math.min(top - y, H - 2 * M), color: line });
        y -= base * 0.6;
        break;
      }
      case "code": {
        const size = base * 0.85, lh = size * 1.35, cw = fonts.m.widthOfTextAtSize("M", size), maxChars = Math.max(10, Math.floor((width - 12) / cw));
        const lines = b.text.replace(/\r\n?/g, "\n").split("\n").flatMap((l) => { const c = clean(l); const out: string[] = []; for (let i = 0; i < Math.max(1, c.length); i += maxChars) out.push(c.slice(i, i + maxChars)); return out; });
        y -= 4;
        for (const l of lines) { ensure(lh); page.drawRectangle({ x: M, y: y - lh, width, height: lh, color: codeBg }); y -= lh; if (l) page.drawText(l, { x: M + 6, y: y + (lh - size) / 2 + 1, size, font: fonts.m, color: ink }); }
        y -= base * 0.8;
        break;
      }
      case "rule": ensure(base); y -= base * 0.6; page.drawLine({ start: { x: M, y }, end: { x: M + width, y }, thickness: 0.7, color: line }); y -= base * 0.6; break;
      case "row": {
        if (!tableCols) { tableCols = 1; for (let k = bi; k < blocks.length && blocks[k].type === "row"; k++) tableCols = Math.max(tableCols, (blocks[k] as { cells: string[] }).cells.length); }
        const size = base * 0.9, lh = size * 1.3, cw = width / tableCols, pad = 3;
        const f = b.header ? fonts.b : fonts.r;
        const wrapped = Array.from({ length: tableCols }, (_, c) => wrapRuns([{ text: b.cells[c] ?? "", style: "r" }], size, cw - pad * 2, b.header).slice(0, 20));
        const rh = Math.max(1, ...wrapped.map((w) => w.length)) * lh + pad * 2;
        ensure(rh);
        if (b.header) page.drawRectangle({ x: M, y: y - rh, width, height: rh, color: codeBg });
        wrapped.forEach((ls, c) => ls.forEach((l, k) => { const t = l.map((p) => p.t).join(""); if (t) page.drawText(t, { x: M + c * cw + pad, y: y - pad - (k + 1) * lh + (lh - size) / 2 + 1, size, font: f, color: ink }); }));
        y -= rh;
        page.drawLine({ start: { x: M, y }, end: { x: M + width, y }, thickness: 0.4, color: line });
        if (blocks[bi + 1]?.type !== "row") y -= base * 0.8;
        break;
      }
    }
  }
  if (o.pageNumbers) {
    const pages = doc.getPages();
    pages.forEach((p, i) => { const t = `${i + 1} / ${pages.length}`; p.drawText(t, { x: W / 2 - fonts.r.widthOfTextAtSize(t, 8) / 2, y: M / 2 - 3, size: 8, font: fonts.r, color: muted }); });
  }
  return savePdf(doc);
}
