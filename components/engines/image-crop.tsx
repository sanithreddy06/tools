"use client";
import * as React from "react";
import { errorMessage } from "@/hooks/use-job";
import { useAsync } from "@/hooks/use-async";
import { Crop } from "lucide-react";
import { canvasToBlob, ctx2d, loadImage, makeCanvas, MIME_EXT, type LoadedImage } from "@/lib/processors/image/canvas";
import { resolveFormat } from "@/lib/processors/image/ops";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Label, Select, Slider } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { NumField, num } from "@/components/tools/calc-bits";
import { ResultCard } from "@/components/tools/common";
import { useObjectUrl } from "@/hooks/use-object-url";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

interface Rect { x: number; y: number; w: number; h: number }
const RATIOS: [string, number | null][] = [["Free", null], ["1:1", 1], ["4:3", 4 / 3], ["3:2", 3 / 2], ["16:9", 16 / 9], ["9:16", 9 / 16], ["4:5", 4 / 5], ["2:3", 2 / 3], ["21:9", 21 / 9]];

function fitRatio(r: Rect, ratio: number | null, W: number, H: number): Rect {
  if (!ratio) return r;
  let w = r.w, h = w / ratio;
  if (h > H) { h = H; w = h * ratio; }
  if (w > W) { w = W; h = w / ratio; }
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  return clamp({ x: cx - w / 2, y: cy - h / 2, w, h }, W, H);
}
function clamp(r: Rect, W: number, H: number): Rect {
  const w = Math.min(Math.max(1, r.w), W), h = Math.min(Math.max(1, r.h), H);
  return { x: Math.min(Math.max(0, r.x), W - w), y: Math.min(Math.max(0, r.y), H - h), w, h };
}

export default function ImageCropEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const imgRes = useAsync(files[0] ? () => loadImage(files[0]) : null, [files], (i) => i.close());
  const img: LoadedImage | null = imgRes.value ?? null;
  // The crop box belongs to the loaded image; a new image starts with an 80% box.
  const defRect = (i: LoadedImage | null): Rect => (i ? { x: i.width * 0.1, y: i.height * 0.1, w: i.width * 0.8, h: i.height * 0.8 } : { x: 0, y: 0, w: 0, h: 0 });
  const [rectState, setRectState] = React.useState<{ img: LoadedImage | null; r: Rect }>({ img: null, r: defRect(null) });
  const rect = rectState.img === img ? rectState.r : defRect(img);
  const setRect = (v: Rect | ((r: Rect) => Rect)) => setRectState((s) => ({ img, r: typeof v === "function" ? v(s.img === img ? s.r : defRect(img)) : v }));
  const [ratio, setRatio] = React.useState<number | null>(null);
  const [quality, setQuality] = React.useState(92);
  const [out, setOut] = React.useState<{ blob: Blob; name: string } | null>(null);
  const [actionErr, setErr] = React.useState("");
  const err = imgRes.error ? errorMessage(imgRes.error) : actionErr;
  const url = useObjectUrl(files[0]);
  const box = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ kind: string; sx: number; sy: number; r: Rect } | null>(null);


  const W = img?.width ?? 1, H = img?.height ?? 1;
  const onDown = (e: React.PointerEvent<HTMLElement>) => {
    const kind = e.currentTarget.dataset.h ?? "move";
    e.preventDefault(); e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind, sx: e.clientX, sy: e.clientY, r: rect };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || !box.current) return;
    const s = W / box.current.clientWidth;
    const dx = (e.clientX - d.sx) * s, dy = (e.clientY - d.sy) * s;
    let { x, y, w, h } = d.r;
    if (d.kind === "move") { x += dx; y += dy; setRect(clamp({ x, y, w, h }, W, H)); return; }
    if (d.kind.includes("w")) { x += dx; w -= dx; } if (d.kind.includes("e")) w += dx;
    if (d.kind.includes("n")) { y += dy; h -= dy; } if (d.kind.includes("s")) h += dy;
    if (ratio) { if (d.kind === "n" || d.kind === "s") w = h * ratio; else h = w / ratio; if (d.kind.includes("n")) y = d.r.y + d.r.h - h; if (d.kind.includes("w")) x = d.r.x + d.r.w - w; }
    if (w < 4 || h < 4) return;
    if (x < 0 || y < 0 || x + w > W || y + h > H) return;
    setRect({ x, y, w, h });
  };
  const crop = async () => {
    if (!img || !files[0]) return;
    try {
      const r = { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.w), h: Math.round(rect.h) };
      const c = makeCanvas(r.w, r.h);
      const x = ctx2d(c);
      const fmt = resolveFormat("keep", files[0].type);
      if (fmt === "image/jpeg") { x.fillStyle = "#fff"; x.fillRect(0, 0, r.w, r.h); }
      x.drawImage(img.source, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
      const blob = await canvasToBlob(c, fmt, fmt === "image/png" ? undefined : quality / 100);
      setOut({ blob, name: `${baseName(files[0].name)}-cropped.${MIME_EXT[fmt]}` });
    } catch (e) { setErr((e as Error).message); }
  };
  const pct = (v: number, t: number) => `${(v / t) * 100}%`;
  const handles = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  const hpos: Record<string, string> = { nw: "left-0 top-0 cursor-nwse-resize", n: "left-1/2 top-0 cursor-ns-resize", ne: "left-full top-0 cursor-nesw-resize", e: "left-full top-1/2 cursor-ew-resize", se: "left-full top-full cursor-nwse-resize", s: "left-1/2 top-full cursor-ns-resize", sw: "left-0 top-full cursor-nesw-resize", w: "left-0 top-1/2 cursor-ew-resize" };

  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); setOut(null); setErr(""); }} kinds={["raster"]} accept="image/*" label="an image" />
      {err && <Alert tone="danger">{err}</Alert>}
      {img && url && (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="flex justify-center rounded-lg border border-border bg-surface-2 p-3">
            <div ref={box} className="relative inline-block touch-none select-none" onPointerMove={onMove} onPointerUp={() => (drag.current = null)}>
              <img src={url} alt="To crop" className="block max-h-[70vh] max-w-full" draggable={false} />
              <div className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)] outline outline-1 outline-black/40" style={{ left: pct(rect.x, W), top: pct(rect.y, H), width: pct(rect.w, W), height: pct(rect.h, H) }} data-h="move" onPointerDown={onDown} role="presentation">
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">{Array.from({ length: 9 }).map((_, i) => <div key={i} className="border border-white/25" />)}</div>
                {handles.map((h) => <span key={h} data-h={h} onPointerDown={onDown} className={`absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-white bg-black/50 ${hpos[h]}`} />)}
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="cr-r">Aspect ratio</Label>
              <Select id="cr-r" value={String(ratio)} onChange={(e) => { const r = e.target.value === "null" ? null : Number(e.target.value); setRatio(r); setRect((x) => fitRatio(x, r, W, H)); }}>
                {RATIOS.map(([l, r]) => <option key={l} value={String(r)}>{l}</option>)}
              </Select></div>
            <div className="grid grid-cols-2 gap-2">
              <NumField label="X" value={String(Math.round(rect.x))} onChange={(v) => setRect((r) => clamp({ ...r, x: num(v) || 0 }, W, H))} />
              <NumField label="Y" value={String(Math.round(rect.y))} onChange={(v) => setRect((r) => clamp({ ...r, y: num(v) || 0 }, W, H))} />
              <NumField label="Width" value={String(Math.round(rect.w))} onChange={(v) => setRect((r) => fitRatio(clamp({ ...r, w: num(v) || 1 }, W, H), ratio, W, H))} />
              <NumField label="Height" value={String(Math.round(rect.h))} onChange={(v) => setRect((r) => clamp({ ...r, h: num(v) || 1, w: ratio ? (num(v) || 1) * ratio : r.w }, W, H))} />
            </div>
            <p className="text-xs text-fg-muted">Original: {W}×{H}px</p>
            {files[0].type !== "image/png" && <Slider label="Quality" value={quality} min={10} max={100} onChange={setQuality} format={(v) => `${v}%`} />}
            <div className="flex gap-2"><Button variant="primary" onClick={crop}><Crop /> Crop</Button><Button variant="ghost" onClick={() => setRect({ x: 0, y: 0, w: W, h: H })}>Select all</Button></div>
            {out && <ResultCard name={out.name} blob={out.blob} originalSize={files[0].size} />}
          </div>
        </div>
      )}
    </div>
  );
}
