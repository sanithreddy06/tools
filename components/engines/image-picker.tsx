"use client";
import * as React from "react";
import { ctx2d, drawToCanvas, loadImage } from "@/lib/processors/image/canvas";
import { fmt, rgbToHex, type RGB } from "@/lib/processors/colour/colour";
import { FileDrop } from "@/components/upload/file-drop";
import { Alert } from "@/components/ui/feedback";
import { ColourFormats, SwatchRow } from "@/components/tools/colour-input";
import type { EngineProps } from "./types";

export default function ImagePickerEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [canvas, setCanvas] = React.useState<HTMLCanvasElement | null>(null);
  const [hover, setHover] = React.useState<{ x: number; y: number; c: RGB } | null>(null);
  const [picked, setPicked] = React.useState<RGB[]>([]);
  const [err, setErr] = React.useState("");
  const view = React.useRef<HTMLCanvasElement>(null);
  const lens = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    setCanvas(null); setErr("");
    if (!files[0]) return;
    loadImage(files[0]).then((i) => { const s = Math.min(1, 4096 / Math.max(i.width, i.height)); setCanvas(drawToCanvas(i, i.width * s, i.height * s)); i.close(); }).catch((e) => setErr(e.message));
  }, [files]);
  React.useEffect(() => {
    if (!canvas || !view.current) return;
    view.current.width = canvas.width; view.current.height = canvas.height;
    ctx2d(view.current).drawImage(canvas, 0, 0);
  }, [canvas]);
  const at = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * canvas!.width), y = Math.floor(((e.clientY - r.top) / r.height) * canvas!.height);
    const d = ctx2d(canvas!, { willReadFrequently: true }).getImageData(x, y, 1, 1).data;
    return { x, y, c: { r: d[0], g: d[1], b: d[2], a: +(d[3] / 255).toFixed(2) } };
  };
  React.useEffect(() => {
    if (!hover || !lens.current || !canvas) return;
    const l = ctx2d(lens.current); l.imageSmoothingEnabled = false;
    l.clearRect(0, 0, 120, 120); l.drawImage(canvas, hover.x - 7, hover.y - 7, 15, 15, 0, 0, 120, 120);
    l.strokeStyle = "#fff"; l.lineWidth = 2; l.strokeRect(56, 56, 8, 8); l.strokeStyle = "#000"; l.lineWidth = 1; l.strokeRect(55, 55, 10, 10);
  }, [hover, canvas]);
  const current = hover?.c ?? picked[0];
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["raster", "svg"]} accept="image/*" label="an image" />
      {err && <Alert tone="danger">{err}</Alert>}
      {canvas && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="rounded-lg border border-border bg-surface-2 p-2">
            <canvas ref={view} className="mx-auto block max-h-[70vh] max-w-full cursor-crosshair touch-none" onPointerMove={(e) => setHover(at(e))} onPointerLeave={() => setHover(null)} onClick={(e) => { const p = at(e); setPicked((x) => [p.c, ...x].slice(0, 12)); }} />
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <canvas ref={lens} width={120} height={120} className="rounded-lg border border-border" aria-hidden />
              <div>{current && <><div className="size-12 rounded-md border border-border" style={{ background: fmt.rgb(current) }} /><p className="mt-1 font-mono text-sm">{rgbToHex(current)}</p></>}{hover && <p className="text-xs text-fg-muted">x {hover.x}, y {hover.y}</p>}</div>
            </div>
            <p className="text-xs text-fg-muted">Hover to magnify, click to pick. Picked colours are listed below.</p>
            {picked[0] && <ColourFormats c={picked[0]} />}
            {picked.length > 1 && <SwatchRow colours={picked} />}
          </div>
        </div>
      )}
    </div>
  );
}
