"use client";
import * as React from "react";
import { ctx2d, drawToCanvas, loadImage, makeCanvas, type LoadedImage } from "@/lib/processors/image/canvas";
import { FileDrop } from "@/components/upload/file-drop";
import { Segmented, Slider } from "@/components/ui/field";
import { Stat } from "@/components/ui/panel";
import { Alert } from "@/components/ui/feedback";
import { useObjectUrl } from "@/hooks/use-object-url";
import { formatBytes } from "@/lib/files/format";
import type { EngineProps } from "./types";

function metrics(a: LoadedImage, b: LoadedImage, amp: number) {
  const s = Math.min(1, 1600 / Math.max(a.width, a.height));
  const w = Math.max(1, Math.round(a.width * s)), h = Math.max(1, Math.round(a.height * s));
  const A = ctx2d(drawToCanvas(a, w, h, "#fff"), { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const B = ctx2d(drawToCanvas(b, w, h, "#fff"), { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const diff = makeCanvas(w, h); const dx = ctx2d(diff); const D = dx.createImageData(w, h);
  let se = 0, changed = 0;
  for (let i = 0; i < A.length; i += 4) {
    const dr = A[i] - B[i], dg = A[i + 1] - B[i + 1], db = A[i + 2] - B[i + 2];
    se += dr * dr + dg * dg + db * db;
    const m = (Math.abs(dr) + Math.abs(dg) + Math.abs(db)) / 3;
    if (m > 2) changed++;
    const v = Math.min(255, m * amp);
    D.data[i] = v; D.data[i + 1] = v * 0.3; D.data[i + 2] = v * 0.3; D.data[i + 3] = 255;
  }
  dx.putImageData(D, 0, 0);
  const mse = se / ((A.length / 4) * 3);
  return { psnr: mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse), mse, changed: changed / (A.length / 4), diff: diff.toDataURL() };
}

export default function ImageCompareEngine(_: EngineProps) {
  const [a, setA] = React.useState<File[]>([]);
  const [b, setB] = React.useState<File[]>([]);
  const [imgs, setImgs] = React.useState<[LoadedImage, LoadedImage] | null>(null);
  const [view, setView] = React.useState<"slider" | "side" | "diff">("slider");
  const [pos, setPos] = React.useState(50);
  const [amp, setAmp] = React.useState(8);
  const [err, setErr] = React.useState("");
  const ua = useObjectUrl(a[0]), ub = useObjectUrl(b[0]);
  React.useEffect(() => {
    setImgs(null); setErr("");
    if (!a[0] || !b[0]) return;
    let live = true;
    Promise.all([loadImage(a[0]), loadImage(b[0])]).then((r) => live && setImgs(r)).catch((e) => setErr(e.message));
    return () => { live = false; };
  }, [a, b]);
  const m = React.useMemo(() => (imgs ? metrics(imgs[0], imgs[1], amp) : null), [imgs, amp]);
  const sameSize = imgs && imgs[0].width === imgs[1].width && imgs[0].height === imgs[1].height;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1"><p className="text-sm font-medium">Image A (reference)</p><FileDrop files={a} onChange={setA} kinds={["raster"]} accept="image/*" label="image A" compact /></div>
        <div className="space-y-1"><p className="text-sm font-medium">Image B (compare)</p><FileDrop files={b} onChange={setB} kinds={["raster"]} accept="image/*" label="image B" compact /></div>
      </div>
      {err && <Alert tone="danger">{err}</Alert>}
      {imgs && m && ua && ub && (
        <>
          <div className="grid gap-2 sm:grid-cols-4">
            <Stat label="PSNR" value={Number.isFinite(m.psnr) ? `${m.psnr.toFixed(2)} dB` : "Identical"} hint="Higher is closer; >40 dB is hard to see" />
            <Stat label="Pixels changed" value={`${(m.changed * 100).toFixed(2)}%`} />
            <Stat label="A" value={`${imgs[0].width}×${imgs[0].height}`} hint={formatBytes(a[0].size)} />
            <Stat label="B" value={`${imgs[1].width}×${imgs[1].height}`} hint={formatBytes(b[0].size)} />
          </div>
          {!sameSize && <Alert tone="warning">The images have different dimensions; B is scaled to A&apos;s size for comparison.</Alert>}
          <Segmented label="View" value={view} onChange={setView} options={[{ value: "slider", label: "Slider" }, { value: "side", label: "Side by side" }, { value: "diff", label: "Difference" }]} />
          {view === "slider" && (
            <div className="space-y-2">
              <div className="relative mx-auto max-w-4xl overflow-hidden rounded-lg border border-border checker select-none">
                <img src={ub} alt="Image B" className="block w-full" style={{ aspectRatio: `${imgs[0].width}/${imgs[0].height}` }} />
                <img src={ua} alt="Image A" className="absolute inset-0 h-full w-full" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
                <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${pos}%` }} />
                <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 text-xs text-white">A</span><span className="absolute right-2 top-2 rounded bg-black/60 px-1.5 text-xs text-white">B</span>
              </div>
              <Slider label="Divider" value={pos} min={0} max={100} onChange={setPos} format={(v) => `${v}%`} />
            </div>
          )}
          {view === "side" && <div className="grid gap-2 md:grid-cols-2"><img src={ua} alt="A" className="w-full rounded-lg border border-border checker" /><img src={ub} alt="B" className="w-full rounded-lg border border-border checker" /></div>}
          {view === "diff" && <div className="space-y-2"><img src={m.diff} alt="Difference map" className="mx-auto w-full max-w-4xl rounded-lg border border-border" /><Slider label="Amplify differences" value={amp} min={1} max={50} onChange={setAmp} format={(v) => `×${v}`} /></div>}
        </>
      )}
    </div>
  );
}
