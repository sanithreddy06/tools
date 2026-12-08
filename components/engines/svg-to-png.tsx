"use client";
import * as React from "react";
import { useDerivedState } from "@/hooks/use-derived-state";
import { useAsync } from "@/hooks/use-async";
import { canvasToBlob, ctx2d, makeCanvas } from "@/lib/processors/image/canvas";
import { sanitizeSvg } from "@/lib/processors/code/sanitize";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Segmented, Slider, Checkbox } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { ColourInput } from "@/components/tools/colour-input";
import { ResultCard } from "@/components/tools/common";
import { baseName } from "@/lib/files/format";

function svgSize(svg: string): { w: number; h: number } {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const el = doc.documentElement;
  const num = (v: string | null) => (v && !v.endsWith("%") ? parseFloat(v) : NaN);
  let w = num(el.getAttribute("width")), h = num(el.getAttribute("height"));
  const vb = el.getAttribute("viewBox")?.split(/[\s,]+/).map(Number);
  if ((!w || !h) && vb?.length === 4) { const r = vb[2] / vb[3]; if (!w && !h) { w = vb[2]; h = vb[3]; } else if (!w) w = h * r; else h = w / r; }
  return { w: w || 300, h: h || 150 };
}

export default function SvgToPngEngine() {
  const [files, setFiles] = React.useState<File[]>([]);
  const [scale, setScale] = React.useState(2);
  const [fmt, setFmt] = React.useState<"image/png" | "image/jpeg" | "image/webp">("image/png");
  const [useBg, setUseBg] = React.useState(false);
  const [bg, setBg] = React.useState("#ffffff");
  const loaded = useAsync(files[0] ? async () => {
    const { clean, removed } = sanitizeSvg(await files[0].text());
    if (!/<svg[\s>]/i.test(clean)) throw new Error("This file doesn't contain an SVG image.");
    return { svg: clean, removed, size: svgSize(clean) };
  } : null, [files]);
  const svg = loaded.value?.svg ?? "", removed = loaded.value?.removed ?? 0, size = loaded.value?.size ?? { w: 0, h: 0 };
  // Conversion output and errors belong to the loaded file.
  const [out, setOut] = useDerivedState(loaded.value, () => null as Blob | null);
  const [convErr, setErr] = useDerivedState(loaded.value, () => "");
  const err = loaded.error ? (loaded.error as Error).message : convErr;
  const W = Math.round(size.w * scale), H = Math.round(size.h * scale);
  const convert = async () => {
    setErr("");
    try {
      const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
      doc.documentElement.setAttribute("width", String(W)); doc.documentElement.setAttribute("height", String(H));
      if (!doc.documentElement.getAttribute("viewBox")) doc.documentElement.setAttribute("viewBox", `0 0 ${size.w} ${size.h}`);
      const blob = new Blob([new XMLSerializer().serializeToString(doc)], { type: "image/svg+xml" });
      const u = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error("The browser couldn't render this SVG.")); img.src = u; });
      const c = makeCanvas(W, H); const x = ctx2d(c);
      if (useBg || fmt === "image/jpeg") { x.fillStyle = bg; x.fillRect(0, 0, W, H); }
      x.drawImage(img, 0, 0, W, H);
      URL.revokeObjectURL(u);
      setOut(await canvasToBlob(c, fmt, 0.95));
    } catch (e) { setErr((e as Error).message); }
  };
  const preview = svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : "";
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["svg"]} accept=".svg,image/svg+xml" label="an SVG file" />
      {err && <Alert tone="danger">{err}</Alert>}
      {svg && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <img src={preview} alt="SVG preview" className="max-h-96 w-full rounded-lg border border-border object-contain checker" />
          <div className="space-y-4">
            <p className="text-sm text-fg-muted">Intrinsic size {Math.round(size.w)}×{Math.round(size.h)}.{removed > 0 && ` Removed ${removed} script/event-handler element(s) for safety.`}</p>
            <Slider label="Scale" value={scale} min={0.25} max={16} step={0.25} onChange={setScale} format={(v) => `${v}× → ${Math.round(size.w * v)}×${Math.round(size.h * v)}`} />
            <Segmented label="Format" value={fmt} onChange={setFmt} options={[{ value: "image/png", label: "PNG" }, { value: "image/jpeg", label: "JPG" }, { value: "image/webp", label: "WebP" }]} />
            <Checkbox label="Background colour" checked={useBg || fmt === "image/jpeg"} onChange={setUseBg} disabled={fmt === "image/jpeg"} />
            {(useBg || fmt === "image/jpeg") && <ColourInput label="Background" value={bg} onChange={setBg} />}
            <Button variant="primary" onClick={convert}>Convert</Button>
            {out && <ResultCard name={`${baseName(files[0].name)}.${fmt.split("/")[1].replace("jpeg", "jpg")}`} blob={out} />}
          </div>
        </div>
      )}
      <p className="text-xs text-fg-muted">SVGs are rendered as images, where browsers never run scripts or load external resources. External fonts and images referenced by URL won&apos;t appear.</p>
    </div>
  );
}
