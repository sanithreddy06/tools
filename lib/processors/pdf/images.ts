import { pdfLib, savePdf, PAGE_SIZES, PT_PER_MM } from "./core";
import { canvasToBlob, drawToCanvas, loadImage } from "@/lib/processors/image/canvas";
import { detectFileType } from "@/lib/files/signature";

export interface ImagesToPdfOpts {
  pageSize: "fit" | keyof typeof PAGE_SIZES;
  orientation: "auto" | "portrait" | "landscape";
  marginMm: number;
  fit: "contain" | "cover" | "stretch";
  jpegQuality: number;
}

/** Builds a PDF, embedding JPG/PNG bytes directly (no quality loss); others are converted first. */
export async function imagesToPdf(files: File[], o: ImagesToPdfOpts, onProgress?: (i: number) => void, signal?: AbortSignal): Promise<Blob> {
  const { PDFDocument } = await pdfLib();
  const doc = await PDFDocument.create();
  doc.setProducer("Saisanith Tools");
  doc.setCreator("Saisanith Tools (in-browser)");
  for (let i = 0; i < files.length; i++) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    onProgress?.(i);
    const f = files[i];
    const kind = (await detectFileType(f))?.id;
    let img;
    if (kind === "jpeg" && !(await hasExifRotation(f))) img = await doc.embedJpg(new Uint8Array(await f.arrayBuffer()));
    else if (kind === "png") img = await doc.embedPng(new Uint8Array(await f.arrayBuffer()));
    else {
      const li = await loadImage(f);
      const c = drawToCanvas(li, li.width, li.height, kind === "jpeg" ? undefined : undefined);
      li.close();
      const opaque = kind === "jpeg";
      const b = await canvasToBlob(c, opaque ? "image/jpeg" : "image/png", opaque ? o.jpegQuality : undefined);
      const bytes = new Uint8Array(await b.arrayBuffer());
      img = opaque ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
    }
    const iw = img.width, ih = img.height;
    let pw: number, ph: number;
    const m = o.marginMm * PT_PER_MM;
    if (o.pageSize === "fit") { pw = iw * 0.75 + 2 * m; ph = ih * 0.75 + 2 * m; } // 96 dpi → pt
    else {
      [pw, ph] = PAGE_SIZES[o.pageSize];
      const land = o.orientation === "landscape" || (o.orientation === "auto" && iw > ih);
      if (land) [pw, ph] = [ph, pw];
    }
    const page = doc.addPage([pw, ph]);
    const aw = pw - 2 * m, ah = ph - 2 * m;
    let w = aw, h = ah;
    if (o.pageSize === "fit") { w = iw * 0.75; h = ih * 0.75; }
    else if (o.fit !== "stretch") {
      const s = o.fit === "contain" ? Math.min(aw / iw, ah / ih) : Math.max(aw / iw, ah / ih);
      w = iw * s; h = ih * s;
    }
    if (o.fit === "cover" && o.pageSize !== "fit") {
      // Clip to the printable area.
      page.pushOperators(...(await clipOps(m, m, aw, ah)));
    }
    page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  }
  return savePdf(doc);
}

async function clipOps(x: number, y: number, w: number, h: number) {
  const lib = await pdfLib();
  return [lib.rectangle(x, y, w, h), lib.clip(), lib.endPath()];
}

/** JPEGs with an EXIF orientation other than 1 must be re-rendered so they appear upright. */
async function hasExifRotation(f: Blob): Promise<boolean> {
  const b = new Uint8Array(await f.slice(0, 65536).arrayBuffer());
  for (let i = 2; i < b.length - 12; ) {
    if (b[i] !== 0xff) return false;
    const marker = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
    if (marker === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78) {
      const t = i + 10, le = b[t] === 0x49;
      const r16 = (o: number) => (le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
      const r32 = (o: number) => (le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0 : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0);
      const ifd = t + r32(t + 4), n = r16(ifd);
      for (let k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (e + 10 > b.length) break; if (r16(e) === 0x0112) return r16(e + 8) !== 1; }
      return false;
    }
    if (marker === 0xda) return false;
    i += 2 + len;
  }
  return false;
}
