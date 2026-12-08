import type { PDFDocument, PDFPage } from "@cantoo/pdf-lib";
import { loadPdf, pdfLib, savePdf, PAGE_SIZES } from "./core";

type Doc = PDFDocument;
const abort = (s?: AbortSignal) => { if (s?.aborted) throw new DOMException("Aborted", "AbortError"); };

export async function mergePdfs(files: { file: Blob; password?: string }[], onProgress?: (i: number) => void, signal?: AbortSignal): Promise<Blob> {
  const { PDFDocument } = await pdfLib();
  const out = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    abort(signal);
    onProgress?.(i);
    const src = await loadPdf(files[i].file, { password: files[i].password });
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  out.setProducer("Saisanith Tools");
  return savePdf(out);
}

/** Copies the given page indices (in order) from src into a new document. */
export async function pickPages(src: Doc, indices: number[]): Promise<Blob> {
  const { PDFDocument } = await pdfLib();
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, indices);
  pages.forEach((p) => out.addPage(p));
  const t = src.getTitle(); if (t) out.setTitle(t);
  return savePdf(out);
}

export async function splitPdf(src: Doc, groups: number[][], signal?: AbortSignal, onProgress?: (i: number) => void): Promise<Blob[]> {
  const out: Blob[] = [];
  for (let i = 0; i < groups.length; i++) { abort(signal); onProgress?.(i); out.push(await pickPages(src, groups[i])); }
  return out;
}

export async function rotatePages(src: Doc, rotations: Map<number, number>): Promise<Blob> {
  const { degrees } = await pdfLib();
  src.getPages().forEach((p, i) => {
    const r = rotations.get(i);
    if (r) p.setRotation(degrees((((p.getRotation().angle + r) % 360) + 360) % 360));
  });
  return savePdf(src);
}

export async function insertBlankPages(src: Doc, afterIndices: number[]): Promise<Blob> {
  const sorted = [...new Set(afterIndices)].sort((a, b) => b - a);
  for (const i of sorted) {
    const ref = src.getPage(Math.max(0, Math.min(i, src.getPageCount() - 1)));
    const { width, height } = ref.getSize();
    src.insertPage(i + 1, [width, height]);
  }
  return savePdf(src);
}

export async function duplicatePages(src: Doc, indices: number[]): Promise<Blob> {
  const order: number[] = [];
  const set = new Set(indices);
  for (let i = 0; i < src.getPageCount(); i++) { order.push(i); if (set.has(i)) order.push(i); }
  return pickPages(src, order);
}

export interface StampOpts {
  mode: "numbers" | "watermark";
  text: string; // numbers: template with {n} {total}; watermark: text
  start: number;
  position: "tl" | "tc" | "tr" | "bl" | "bc" | "br" | "center";
  size: number;
  colour: [number, number, number];
  opacity: number;
  angle: number;
  marginPt: number;
  pages: number[];
  skipFirst: boolean;
}

export async function stampPdf(src: Doc, o: StampOpts): Promise<Blob> {
  const lib = await pdfLib();
  const font = await src.embedFont(o.mode === "watermark" ? lib.StandardFonts.HelveticaBold : lib.StandardFonts.Helvetica);
  const pages = src.getPages();
  const targets = new Set(o.pages);
  const total = pages.length;
  pages.forEach((page, i) => {
    if (!targets.has(i) || (o.skipFirst && i === 0)) return;
    const n = o.start + i - (o.skipFirst ? 1 : 0);
    const text = o.mode === "numbers" ? o.text.replace(/\{n\}/g, String(n)).replace(/\{total\}/g, String(total - (o.skipFirst ? 1 : 0) + o.start - 1)) : o.text;
    const { width, height } = page.getSize();
    const box = page.getCropBox();
    const tw = font.widthOfTextAtSize(text, o.size), th = font.heightAtSize(o.size);
    const color = lib.rgb(o.colour[0], o.colour[1], o.colour[2]);
    // Page rotation: we draw in unrotated coordinates; visual placement follows the page's /Rotate.
    const rot = page.getRotation().angle % 360;
    if (o.mode === "watermark" && o.position === "center") {
      const rad = (o.angle * Math.PI) / 180;
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      page.drawText(text, {
        x: cx - (Math.cos(rad) * tw) / 2 + (Math.sin(rad) * th) / 4,
        y: cy - (Math.sin(rad) * tw) / 2 - (Math.cos(rad) * th) / 4,
        size: o.size, font, color, opacity: o.opacity, rotate: lib.degrees(o.angle + rot),
      });
      return;
    }
    const m = o.marginPt;
    let W = box.width, H = box.height;
    if (rot === 90 || rot === 270) [W, H] = [H, W];
    const col = o.position[1] ?? "c", row = o.position[0];
    const vx = col === "l" ? m : col === "r" ? W - m - tw : (W - tw) / 2;
    const vy = row === "t" ? H - m - th : m;
    // Map visual (rotated) coordinates back to page space.
    let x = vx, y = vy;
    if (rot === 90) { x = vy + th; y = vx; } else if (rot === 180) { x = W - vx; y = H - vy; } else if (rot === 270) { x = W - vy - th; y = H - vx; }
    void width; void height;
    page.drawText(text, { x: box.x + x, y: box.y + y, size: o.size, font, color, opacity: o.opacity, rotate: lib.degrees(rot) });
  });
  return savePdf(src);
}

export async function protectPdf(src: Doc, userPassword: string, ownerPassword: string, perms: { printing: boolean; copying: boolean; modifying: boolean; annotating: boolean }): Promise<Blob> {
  src.encrypt({
    userPassword, ownerPassword: ownerPassword || userPassword,
    permissions: { printing: perms.printing ? "highResolution" : false, copying: perms.copying, modifying: perms.modifying, annotating: perms.annotating, fillingForms: perms.annotating, contentAccessibility: true, documentAssembly: perms.modifying },
  });
  return savePdf(src, { objectStreams: false });
}

/** Re-saves a document that was opened with its password, without encryption. */
export async function unlockPdf(src: Doc): Promise<Blob> {
  const { PDFDocument } = await pdfLib();
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  copyInfo(src, out);
  return savePdf(out);
}

function copyInfo(a: Doc, b: Doc) {
  const t = a.getTitle(), au = a.getAuthor(), s = a.getSubject(), k = a.getKeywords(), c = a.getCreator();
  if (t) b.setTitle(t); if (au) b.setAuthor(au); if (s) b.setSubject(s); if (k) b.setKeywords([k]); if (c) b.setCreator(c);
}

export async function changePageSize(src: Doc, size: [number, number], o: { orientation: "auto" | "portrait" | "landscape"; fit: "fit" | "fill" | "stretch" }): Promise<Blob> {
  const { PDFDocument, degrees } = await pdfLib();
  const out = await PDFDocument.create();
  const embedded = await out.embedPages(src.getPages());
  src.getPages().forEach((p, i) => {
    const e = embedded[i];
    const angle = ((p.getRotation().angle % 360) + 360) % 360;
    const sideways = angle === 90 || angle === 270;
    // Visual (as displayed) size of the source page.
    const pw = sideways ? e.height : e.width, ph = sideways ? e.width : e.height;
    let [W, H] = size;
    const land = o.orientation === "landscape" || (o.orientation === "auto" && pw > ph);
    if (land !== W > H) [W, H] = [H, W];
    const page = out.addPage([W, H]);
    const s = o.fit === "fit" ? Math.min(W / pw, H / ph) : Math.max(W / pw, H / ph);
    const w = o.fit === "stretch" ? W : pw * s, h = o.fit === "stretch" ? H : ph * s;
    const x0 = (W - w) / 2, y0 = (H - h) / 2;
    // Bake the source /Rotate into the drawing so the new page needs none.
    if (angle === 90) page.drawPage(e, { x: x0, y: y0 + h, width: h, height: w, rotate: degrees(-90) });
    else if (angle === 270) page.drawPage(e, { x: x0 + w, y: y0, width: h, height: w, rotate: degrees(90) });
    else if (angle === 180) page.drawPage(e, { x: x0 + w, y: y0 + h, width: w, height: h, rotate: degrees(180) });
    else page.drawPage(e, { x: x0, y: y0, width: w, height: h });
  });
  copyInfo(src, out);
  return savePdf(out);
}

export async function cropPdf(src: Doc, marginsPt: { top: number; right: number; bottom: number; left: number }, pages: number[]): Promise<Blob> {
  const set = new Set(pages);
  src.getPages().forEach((p: PDFPage, i) => {
    if (!set.has(i)) return;
    const b = p.getCropBox();
    const w = b.width - marginsPt.left - marginsPt.right, h = b.height - marginsPt.top - marginsPt.bottom;
    if (w < 10 || h < 10) throw new Error(`The margins are larger than page ${i + 1}.`);
    p.setCropBox(b.x + marginsPt.left, b.y + marginsPt.bottom, w, h);
    p.setTrimBox(b.x + marginsPt.left, b.y + marginsPt.bottom, w, h);
  });
  return savePdf(src);
}

export async function flattenPdf(src: Doc): Promise<{ blob: Blob; fields: number }> {
  const form = src.getForm();
  const fields = form.getFields().length;
  form.flatten({ updateFieldAppearances: true });
  return { blob: await savePdf(src), fields };
}

/** Lenient re-parse + rebuild into a fresh document. */
export async function repairPdf(file: Blob): Promise<{ blob: Blob; pages: number; skipped: number }> {
  const { PDFDocument } = await pdfLib();
  const bytes = new Uint8Array(await file.arrayBuffer());
  let src: Doc;
  try {
    src = await PDFDocument.load(bytes, { ignoreEncryption: true, throwOnInvalidObject: false, updateMetadata: false });
  } catch (e) {
    throw new Error(`The file couldn't be parsed at all: ${(e as Error).message}`);
  }
  if (src.isEncrypted) throw new Error("This PDF is encrypted. Remove the password first, then repair.");
  const out = await PDFDocument.create();
  let skipped = 0;
  for (const i of src.getPageIndices()) {
    try { const [p] = await out.copyPages(src, [i]); out.addPage(p); } catch { skipped++; }
  }
  if (out.getPageCount() === 0) throw new Error("No pages could be recovered from this file.");
  copyInfo(src, out);
  return { blob: await savePdf(out), pages: out.getPageCount(), skipped };
}

export const PRESET_SIZES = PAGE_SIZES;
