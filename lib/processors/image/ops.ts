import { applyMatrix, blurImageData, filterMatrix, type FilterValues } from "./filters";
import { canvasToBlob, ctx2d, drawToCanvas, loadImage, makeCanvas, resizeCanvas, MIME_EXT } from "./canvas";
import { baseName } from "@/lib/files/format";

export type OutFormat = "keep" | "image/png" | "image/jpeg" | "image/webp" | "image/avif";
export type Position = "tl" | "tc" | "tr" | "ml" | "mc" | "mr" | "bl" | "bc" | "br" | "tile";

export interface ImageOpts {
  mode: string;
  format: OutFormat;
  quality: number; // 0–1
  background: string; // used when flattening to JPG and for rotate/border/background
  // resize
  resizeBy: "pixels" | "percent";
  width: number | "";
  height: number | "";
  percent: number;
  lockAspect: boolean;
  noUpscale: boolean;
  maxSide: number | ""; // compress
  // rotate / flip
  angle: number;
  flipH: boolean;
  flipV: boolean;
  // watermark
  text: string;
  textSize: number; // % of shorter side
  textColour: string;
  opacity: number; // 0–1
  position: Position;
  // border
  borderWidth: number;
  // rounded
  radius: number; // % of shorter side; 50 = circle/ellipse
  circle: boolean;
  // filter
  filters: FilterValues;
  // pixelate
  block: number;
  // social
  targetW: number;
  targetH: number;
  fit: "cover" | "contain";
}

export interface ImageResult { blob: Blob; name: string; width: number; height: number; note?: string }

export function resolveFormat(fmt: OutFormat, inputType: string): Exclude<OutFormat, "keep"> {
  if (fmt !== "keep") return fmt;
  if (inputType === "image/jpeg" || inputType === "image/png" || inputType === "image/webp") return inputType;
  return "image/png";
}
const lossy = (t: string) => t === "image/jpeg" || t === "image/webp" || t === "image/avif";

export async function processImage(file: File, o: ImageOpts, signal?: AbortSignal): Promise<ImageResult> {
  const img = await loadImage(file);
  try {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    let fmt = resolveFormat(o.format, file.type);
    if (o.mode === "rounded" && fmt === "image/jpeg") fmt = "image/png";
    const flatten = fmt === "image/jpeg" ? o.background || "#ffffff" : undefined;
    let c: HTMLCanvasElement;
    let note: string | undefined;
    const W = img.width, H = img.height;

    switch (o.mode) {
      case "resize": {
        let w: number, h: number;
        if (o.resizeBy === "percent") { w = (W * o.percent) / 100; h = (H * o.percent) / 100; }
        else {
          const tw = o.width === "" ? 0 : o.width, th = o.height === "" ? 0 : o.height;
          if (!tw && !th) throw new Error("Enter a width or a height.");
          if (o.lockAspect) {
            const s = tw && th ? Math.min(tw / W, th / H) : tw ? tw / W : th / H;
            w = W * s; h = H * s;
          } else { w = tw || W; h = th || H; }
        }
        if (o.noUpscale && (w > W || h > H)) { const s = Math.min(W / w, H / h); w *= s; h *= s; note = "Kept at original size (no upscaling)."; }
        w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
        c = resizeCanvas(drawToCanvas(img, W, H, flatten), w, h);
        break;
      }
      case "compress": {
        let w = W, h = H;
        if (o.maxSide && Math.max(W, H) > o.maxSide) { const s = o.maxSide / Math.max(W, H); w = Math.round(W * s); h = Math.round(H * s); }
        c = w === W ? drawToCanvas(img, W, H, flatten) : resizeCanvas(drawToCanvas(img, W, H, flatten), w, h);
        break;
      }
      case "rotate": {
        const a = ((o.angle % 360) + 360) % 360, rad = (a * Math.PI) / 180;
        const sin = Math.abs(Math.sin(rad)), cos = Math.abs(Math.cos(rad));
        const nw = Math.round(W * cos + H * sin), nh = Math.round(W * sin + H * cos);
        c = makeCanvas(nw, nh);
        const x = ctx2d(c);
        const square = a % 90 === 0;
        if ((!square || flatten) && (flatten || o.background !== "transparent")) { x.fillStyle = flatten ?? o.background; x.fillRect(0, 0, nw, nh); }
        x.translate(nw / 2, nh / 2); x.rotate(rad);
        x.imageSmoothingQuality = "high";
        x.drawImage(img.source, -W / 2, -H / 2, W, H);
        break;
      }
      case "flip": {
        c = makeCanvas(W, H);
        const x = ctx2d(c);
        if (flatten) { x.fillStyle = flatten; x.fillRect(0, 0, W, H); }
        x.translate(o.flipH ? W : 0, o.flipV ? H : 0); x.scale(o.flipH ? -1 : 1, o.flipV ? -1 : 1);
        x.drawImage(img.source, 0, 0, W, H);
        break;
      }
      case "watermark": {
        c = drawToCanvas(img, W, H, flatten);
        const x = ctx2d(c);
        const size = Math.max(8, (Math.min(W, H) * o.textSize) / 100);
        x.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
        x.fillStyle = o.textColour; x.globalAlpha = o.opacity;
        x.shadowColor = "rgba(0,0,0,0.35)"; x.shadowBlur = size / 12;
        const text = o.text || "© Your name";
        const tw = x.measureText(text).width, pad = size * 0.6;
        if (o.position === "tile") {
          x.save(); x.translate(W / 2, H / 2); x.rotate(-Math.PI / 6);
          const stepX = tw + size * 3, stepY = size * 4, R = Math.hypot(W, H);
          x.textAlign = "center"; x.textBaseline = "middle";
          for (let yy = -R; yy < R; yy += stepY) for (let xx = -R; xx < R; xx += stepX) x.fillText(text, xx + ((yy / stepY) % 2 ? stepX / 2 : 0), yy);
          x.restore();
        } else {
          const col = o.position[1], row = o.position[0];
          x.textAlign = col === "l" ? "left" : col === "r" ? "right" : "center";
          x.textBaseline = row === "t" ? "top" : row === "b" ? "bottom" : "middle";
          x.fillText(text, col === "l" ? pad : col === "r" ? W - pad : W / 2, row === "t" ? pad : row === "b" ? H - pad : H / 2);
        }
        break;
      }
      case "border": {
        const b = Math.max(0, Math.round(o.borderWidth));
        c = makeCanvas(W + 2 * b, H + 2 * b);
        const x = ctx2d(c);
        x.fillStyle = o.background; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img.source, b, b, W, H);
        break;
      }
      case "rounded": {
        c = makeCanvas(W, H);
        const x = ctx2d(c);
        x.beginPath();
        if (o.circle) x.ellipse(W / 2, H / 2, W / 2, H / 2, 0, 0, Math.PI * 2);
        else x.roundRect(0, 0, W, H, (Math.min(W, H) * o.radius) / 100);
        x.clip();
        x.drawImage(img.source, 0, 0, W, H);
        break;
      }
      case "background": {
        c = drawToCanvas(img, W, H, o.background);
        break;
      }
      case "filter": {
        c = drawToCanvas(img, W, H);
        const x = ctx2d(c, { willReadFrequently: true });
        const d = x.getImageData(0, 0, W, H);
        applyMatrix(d, filterMatrix(o.filters));
        if (o.filters.blur > 0) blurImageData(d, (o.filters.blur * Math.max(W, H)) / 1000);
        x.putImageData(d, 0, 0);
        if (flatten) { const f = makeCanvas(W, H); const fx = ctx2d(f); fx.fillStyle = flatten; fx.fillRect(0, 0, W, H); fx.drawImage(c, 0, 0); c = f; }
        break;
      }
      case "pixelate": {
        const bs = Math.max(2, Math.round(o.block));
        const small = makeCanvas(Math.max(1, Math.ceil(W / bs)), Math.max(1, Math.ceil(H / bs)));
        const sx = ctx2d(small); sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = "medium";
        sx.drawImage(img.source, 0, 0, small.width, small.height);
        c = makeCanvas(W, H);
        const x = ctx2d(c);
        if (flatten) { x.fillStyle = flatten; x.fillRect(0, 0, W, H); }
        x.imageSmoothingEnabled = false;
        x.drawImage(small, 0, 0, small.width * bs, small.height * bs);
        break;
      }
      case "social": {
        const tw = o.targetW, th = o.targetH;
        c = makeCanvas(tw, th);
        const x = ctx2d(c);
        x.fillStyle = flatten ?? o.background; if (o.fit === "contain" || flatten) x.fillRect(0, 0, tw, th);
        const s = o.fit === "cover" ? Math.max(tw / W, th / H) : Math.min(tw / W, th / H);
        const dw = W * s, dh = H * s;
        const src = s < 0.5 ? resizeCanvas(drawToCanvas(img, W, H), Math.round(dw), Math.round(dh)) : img.source;
        x.imageSmoothingQuality = "high";
        x.drawImage(src, (tw - dw) / 2, (th - dh) / 2, dw, dh);
        break;
      }
      default: // convert, strip
        c = drawToCanvas(img, W, H, flatten);
    }
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    let blob = await canvasToBlob(c, fmt, lossy(fmt) ? o.quality : undefined);
    if (o.mode === "compress" && blob.size >= file.size && fmt === file.type && c.width === W) {
      blob = file;
      note = "Couldn't make this file smaller at these settings, so the original is kept.";
    }
    const ext = MIME_EXT[blob.type] ?? "png";
    const suffix = { convert: "", compress: "-compressed", strip: "-clean" }[o.mode] ?? `-${o.mode}`;
    return { blob, name: `${baseName(file.name)}${suffix}.${ext}`, width: c.width, height: c.height, note };
  } finally {
    img.close();
  }
}
