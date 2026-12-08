/**
 * Canvas helpers shared by image tools. Everything runs in the page; files are
 * decoded with the browser's own image decoders.
 */
export const MAX_PIXELS = 100_000_000; // ~100 MP: beyond this most browsers fail to allocate canvases.
export const MAX_CANVAS_SIDE = 16384;

export type Canvas2D = HTMLCanvasElement | OffscreenCanvas;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  if (w * h > MAX_PIXELS || w > MAX_CANVAS_SIDE || h > MAX_CANVAS_SIDE)
    throw new Error(`The output would be ${w}×${h} pixels, which is larger than browsers can safely handle (max ${MAX_CANVAS_SIDE}px per side).`);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function ctx2d(c: HTMLCanvasElement, opts?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D {
  const x = c.getContext("2d", opts);
  if (!x) throw new Error("Your browser could not create a drawing surface (canvas). Try a smaller image.");
  return x;
}

export interface LoadedImage {
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  close: () => void;
}

/** Decodes an image file. EXIF orientation is applied (browser default). */
export async function loadImage(file: Blob): Promise<LoadedImage> {
  if (file.type === "image/svg+xml") return loadViaElement(file);
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    if (bmp.width * bmp.height > MAX_PIXELS) {
      bmp.close();
      throw new Error("This image is larger than 100 megapixels, which browsers can't process reliably.");
    }
    return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
  } catch (e) {
    if ((e as Error).message?.includes("megapixels")) throw e;
    return loadViaElement(file);
  }
}

function loadViaElement(file: Blob): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      let w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) { w = 1024; h = 1024; } // SVG without intrinsic size
      resolve({ source: img, width: w, height: h, close: () => URL.revokeObjectURL(url) });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Your browser can't decode this image format."));
    };
    img.src = url;
  });
}

export function canvasToBlob(c: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => {
      if (!b) return reject(new Error(`Your browser can't encode ${type.replace("image/", "").toUpperCase()} images.`));
      if (b.type !== type) return reject(new Error(`Your browser doesn't support encoding ${type.replace("image/", "").toUpperCase()} — it produced ${b.type} instead.`));
      resolve(b);
    }, type, quality),
  );
}

/** Draws a loaded image into a new canvas at (optionally) a new size. */
export function drawToCanvas(img: LoadedImage, w = img.width, h = img.height, background?: string): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  const x = ctx2d(c);
  if (background) { x.fillStyle = background; x.fillRect(0, 0, c.width, c.height); }
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = "high";
  x.drawImage(img.source, 0, 0, c.width, c.height);
  return c;
}

/** High-quality downscale by repeated halving (avoids aliasing on big reductions). */
export function resizeCanvas(src: HTMLCanvasElement, w: number, h: number): HTMLCanvasElement {
  let cur = src;
  while (cur.width / 2 >= w && cur.height / 2 >= h && cur.width > 2) {
    const half = makeCanvas(Math.round(cur.width / 2), Math.round(cur.height / 2));
    const x = ctx2d(half);
    x.imageSmoothingQuality = "high";
    x.drawImage(cur, 0, 0, half.width, half.height);
    cur = half;
  }
  const out = makeCanvas(w, h);
  const x = ctx2d(out);
  x.imageSmoothingQuality = "high";
  x.drawImage(cur, 0, 0, w, h);
  return out;
}

const encodeCache = new Map<string, boolean>();
/** Checks whether this browser can encode a format via canvas. */
export async function canEncode(type: string): Promise<boolean> {
  if (encodeCache.has(type)) return encodeCache.get(type)!;
  const c = document.createElement("canvas");
  c.width = c.height = 2;
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, type, 0.8));
  const ok = !!b && b.type === type;
  encodeCache.set(type, ok);
  return ok;
}

export async function canDecode(dataUrl: string): Promise<boolean> {
  return new Promise((r) => {
    const i = new Image();
    i.onload = () => r(i.width > 0);
    i.onerror = () => r(false);
    i.src = dataUrl;
  });
}

export const IMAGE_MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", gif: "image/gif", bmp: "image/bmp" };
export const MIME_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif", "image/bmp": "bmp", "image/x-icon": "ico" };

/** Samples pixel data, downscaled so analysis stays fast. */
export function samplePixels(img: LoadedImage, maxSide = 256): ImageData {
  const s = Math.min(1, maxSide / Math.max(img.width, img.height));
  const c = drawToCanvas(img, Math.max(1, Math.round(img.width * s)), Math.max(1, Math.round(img.height * s)));
  return ctx2d(c, { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
}
