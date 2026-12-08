import type { PDFDocument as PDFDocumentT } from "@cantoo/pdf-lib";

export type PdfLib = typeof import("@cantoo/pdf-lib");
let libP: Promise<PdfLib> | null = null;
/** Lazy-loads pdf-lib (only on PDF tool pages). */
export function pdfLib(): Promise<PdfLib> {
  return (libP ??= import("@cantoo/pdf-lib"));
}

export class PasswordRequiredError extends Error {
  constructor(public wrong = false) {
    super(wrong ? "That password is incorrect." : "This PDF is password-protected. Enter its password to continue.");
    this.name = "PasswordRequiredError";
  }
}

export async function loadPdf(file: Blob, opts: { password?: string; ignoreEncryption?: boolean } = {}): Promise<PDFDocumentT> {
  const { PDFDocument } = await pdfLib();
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    const doc = await PDFDocument.load(bytes, { password: opts.password, ignoreEncryption: opts.ignoreEncryption, updateMetadata: false, throwOnInvalidObject: false });
    return doc;
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (/encrypt|password/i.test(msg)) throw new PasswordRequiredError(!!opts.password);
    throw new Error(`This PDF couldn't be read (${msg.slice(0, 160)}). It may be damaged — try the Repair PDF tool.`);
  }
}

export async function savePdf(doc: PDFDocumentT, opts: { objectStreams?: boolean } = {}): Promise<Blob> {
  const bytes = await doc.save({ useObjectStreams: opts.objectStreams ?? true });
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

export const PAGE_SIZES: Record<string, [number, number]> = {
  A3: [841.89, 1190.55], A4: [595.28, 841.89], A5: [419.53, 595.28], Letter: [612, 792], Legal: [612, 1008], Tabloid: [792, 1224],
};
export const PT_PER_MM = 72 / 25.4;

/**
 * Parses page selections like "1-3, 5, 8-", "odd", "even", "last" into
 * zero-based indices (ordered, duplicates kept if `keepDuplicates`).
 */
export function parsePageRanges(spec: string, pageCount: number, keepDuplicates = false): number[] {
  const out: number[] = [];
  const s = spec.trim().toLowerCase();
  if (!s || s === "all") return Array.from({ length: pageCount }, (_, i) => i);
  for (const raw of s.split(/[,;\s]+/).filter(Boolean)) {
    if (raw === "odd" || raw === "even") {
      for (let i = raw === "odd" ? 0 : 1; i < pageCount; i += 2) out.push(i);
      continue;
    }
    const part = raw.replace(/last|end/g, String(pageCount));
    const m = part.match(/^(\d*)-(\d*)$/);
    if (m) {
      const a = m[1] ? +m[1] : 1, b = m[2] ? +m[2] : pageCount;
      if (a < 1 || b < 1 || a > pageCount || b > pageCount) throw new Error(`“${raw}” is outside 1–${pageCount}.`);
      const step = a <= b ? 1 : -1;
      for (let i = a; step > 0 ? i <= b : i >= b; i += step) out.push(i - 1);
    } else if (/^\d+$/.test(part)) {
      const n = +part;
      if (n < 1 || n > pageCount) throw new Error(`Page ${n} doesn't exist (the PDF has ${pageCount} pages).`);
      out.push(n - 1);
    } else throw new Error(`Can't read “${raw}”. Use forms like 1-3, 5, 8-, odd, even, last.`);
  }
  return keepDuplicates ? out : [...new Set(out)];
}

/** Lazy pdf.js loader for rendering/text extraction. */
type Pdfjs = typeof import("pdfjs-dist");
let jsP: Promise<Pdfjs> | null = null;
export function pdfjs(): Promise<Pdfjs> {
  return (jsP ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
    return m;
  }));
}

export async function openPdfjs(file: Blob, password?: string) {
  const lib = await pdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  const task = lib.getDocument({
    data, password, enableXfa: false, useSystemFonts: true,
    cMapUrl: "/vendor/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/vendor/pdfjs/standard_fonts/",
    wasmUrl: "/vendor/pdfjs/wasm/", iccUrl: "/vendor/pdfjs/iccs/",
  });
  try {
    return await task.promise;
  } catch (e) {
    const err = e as { name?: string; code?: number; message?: string };
    if (err?.name === "PasswordException") throw new PasswordRequiredError(err.code === 2);
    throw new Error(`This PDF couldn't be opened: ${err?.message ?? e}`);
  }
}

/** Renders one pdf.js page to a canvas at a given scale. */
export async function renderPage(page: import("pdfjs-dist").PDFPageProxy, scale: number, background = "#ffffff"): Promise<HTMLCanvasElement> {
  const vp = page.getViewport({ scale });
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.floor(vp.width));
  c.height = Math.max(1, Math.floor(vp.height));
  if (c.width * c.height > 60_000_000) throw new Error("That resolution is too large for the browser. Lower the DPI.");
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvas: c, canvasContext: ctx, viewport: vp }).promise;
  return c;
}
