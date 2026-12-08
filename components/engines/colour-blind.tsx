"use client";
import * as React from "react";
import { CVD, cvdLut, parseColour, rgbToHex, simulateCvd } from "@/lib/processors/colour/colour";
import { canvasToBlob, ctx2d, drawToCanvas, loadImage } from "@/lib/processors/image/canvas";
import { Segmented } from "@/components/ui/field";
import { FileDrop } from "@/components/upload/file-drop";
import { ColourInput, SwatchRow } from "@/components/tools/colour-input";
import { DownloadButton } from "@/components/tools/common";
import { Alert, Spinner } from "@/components/ui/feedback";
import { useObjectUrl } from "@/hooks/use-object-url";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

const KINDS = Object.keys(CVD) as (keyof typeof CVD)[];
const LABEL: Record<string, string> = { protanopia: "Protanopia (no red cones)", deuteranopia: "Deuteranopia (no green cones)", tritanopia: "Tritanopia (no blue cones)", achromatopsia: "Achromatopsia (no colour)" };

async function simulateImage(file: File, kind: string): Promise<Blob> {
  const img = await loadImage(file);
  const scale = Math.min(1, 2400 / Math.max(img.width, img.height));
  const c = drawToCanvas(img, img.width * scale, img.height * scale);
  img.close();
  const x = ctx2d(c, { willReadFrequently: true });
  const d = x.getImageData(0, 0, c.width, c.height);
  const { toLin, fromLin } = cvdLut();
  const m = CVD[kind];
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const R = toLin[p[i]], G = toLin[p[i + 1]], B = toLin[p[i + 2]];
    if (!m) { const y = fromLin(0.2126 * R + 0.7152 * G + 0.0722 * B); p[i] = p[i + 1] = p[i + 2] = y; }
    else { p[i] = fromLin(m[0] * R + m[1] * G + m[2] * B); p[i + 1] = fromLin(m[3] * R + m[4] * G + m[5] * B); p[i + 2] = fromLin(m[6] * R + m[7] * G + m[8] * B); }
  }
  x.putImageData(d, 0, 0);
  return canvasToBlob(c, "image/png");
}

function ImageMode() {
  const [files, setFiles] = React.useState<File[]>([]);
  const [kind, setKind] = React.useState<string>("deuteranopia");
  const [out, setOut] = React.useState<Blob | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  const src = useObjectUrl(files[0]);
  const dst = useObjectUrl(out);
  React.useEffect(() => {
    if (!files[0]) return;
    let live = true; setBusy(true); setErr("");
    simulateImage(files[0], kind).then((b) => live && setOut(b)).catch((e) => live && setErr(e.message)).finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [files, kind]);
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["raster", "svg"]} accept="image/*" label="an image" />
      {files[0] && (
        <>
          <Segmented label="Simulation" value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: k[0].toUpperCase() + k.slice(1) }))} />
          {err && <Alert tone="danger">{err}</Alert>}
          <div className="grid gap-3 md:grid-cols-2">
            <figure className="space-y-1"><figcaption className="text-xs text-fg-muted">Original</figcaption>{src && <img src={src} alt="Original" className="max-h-[28rem] w-full rounded-md border border-border object-contain checker" />}</figure>
            <figure className="space-y-1"><figcaption className="flex items-center gap-2 text-xs text-fg-muted">{LABEL[kind]} {busy && <Spinner />}</figcaption>{dst && <img src={dst} alt={`Simulated ${kind}`} className="max-h-[28rem] w-full rounded-md border border-border object-contain checker" />}</figure>
          </div>
          {out && <DownloadButton blob={out} filename={`${baseName(files[0].name)}-${kind}.png`} label="Download simulation" />}
        </>
      )}
    </div>
  );
}

function ColourMode() {
  const [list, setList] = React.useState("#d62728, #2ca02c, #1f77b4, #ff7f0e, #9467bd");
  const [one, setOne] = React.useState("#d62728");
  const cols = list.split(/[\s,;]+/).map(parseColour).filter(Boolean) as NonNullable<ReturnType<typeof parseColour>>[];
  const c = parseColour(one);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[240px_1fr]">
        <ColourInput label="Single colour" value={one} onChange={setOne} />
        <div className="flex flex-col gap-1.5"><label htmlFor="cb-list" className="text-[13px] font-medium">Palette to check (comma-separated)</label><input id="cb-list" value={list} onChange={(e) => setList(e.target.value)} className="h-10 rounded-md border border-border-strong bg-surface px-3 font-mono text-sm" /></div>
      </div>
      {c && <div className="flex flex-wrap gap-3">{["normal", ...KINDS].map((k) => { const s = k === "normal" ? c : simulateCvd(c, k); return <div key={k} className="text-center"><div className="h-16 w-24 rounded-md border border-border" style={{ background: rgbToHex(s) }} /><div className="mt-1 text-xs text-fg-muted">{k}</div><div className="font-mono text-xs">{rgbToHex(s)}</div></div>; })}</div>}
      {cols.length > 0 && (
        <div className="space-y-3">
          <div className="space-y-1"><p className="text-xs text-fg-muted">Normal vision</p><SwatchRow colours={cols} /></div>
          {KINDS.map((k) => <div key={k} className="space-y-1"><p className="text-xs text-fg-muted">{LABEL[k]}</p><SwatchRow colours={cols.map((x) => simulateCvd(x, k))} /></div>)}
        </div>
      )}
      <p className="text-xs text-fg-muted">Uses the Machado et al. (2009) model at full severity. Real colour vision varies between people; treat this as a guide.</p>
    </div>
  );
}

export default function ColourBlindEngine(_: EngineProps) {
  const [mode, setMode] = React.useState<"colour" | "image">("image");
  return (
    <div className="space-y-4">
      <Segmented label="Input" value={mode} onChange={setMode} options={[{ value: "image", label: "Image" }, { value: "colour", label: "Colours" }]} />
      {mode === "image" ? <ImageMode /> : <ColourMode />}
    </div>
  );
}
