"use client";
import * as React from "react";
import { LayoutGrid } from "lucide-react";
import { canvasToBlob, ctx2d, loadImage, makeCanvas, resizeCanvas, drawToCanvas } from "@/lib/processors/image/canvas";
import { FileDrop } from "@/components/upload/file-drop";
import { SortableFiles } from "@/components/upload/sortable-files";
import { Button } from "@/components/ui/button";
import { Checkbox, Segmented, Slider } from "@/components/ui/field";
import { ColourInput } from "@/components/tools/colour-input";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { useObjectUrl } from "@/hooks/use-object-url";
import type { EngineProps } from "./types";

export default function ContactSheetEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [cols, setCols] = React.useState(4);
  const [cell, setCell] = React.useState(300);
  const [gap, setGap] = React.useState(12);
  const [captions, setCaptions] = React.useState(true);
  const [bg, setBg] = React.useState("#ffffff");
  const [fit, setFit] = React.useState<"contain" | "cover">("contain");
  const [fmt, setFmt] = React.useState<"image/png" | "image/jpeg">("image/jpeg");
  const job = useJob<Blob>();
  const url = useObjectUrl(job.state.status === "done" ? job.state.result : null);
  const make = () => job.run(async ({ progress, signal }) => {
    const rows = Math.ceil(files.length / cols);
    const capH = captions ? Math.round(cell * 0.12) : 0;
    const W = cols * cell + (cols + 1) * gap, H = rows * (cell + capH) + (rows + 1) * gap;
    const c = makeCanvas(W, H);
    const x = ctx2d(c);
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    for (let i = 0; i < files.length; i++) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      progress(i / files.length, `Placing ${files[i].name}`);
      const cx = gap + (i % cols) * (cell + gap), cy = gap + Math.floor(i / cols) * (cell + capH + gap);
      try {
        const img = await loadImage(files[i]);
        const s = fit === "contain" ? Math.min(cell / img.width, cell / img.height) : Math.max(cell / img.width, cell / img.height);
        const w = Math.round(img.width * s), h = Math.round(img.height * s);
        const small = resizeCanvas(drawToCanvas(img), Math.max(1, w), Math.max(1, h));
        img.close();
        x.save(); x.beginPath(); x.rect(cx, cy, cell, cell); x.clip();
        x.drawImage(small, cx + (cell - w) / 2, cy + (cell - h) / 2);
        x.restore();
      } catch {
        x.fillStyle = "#ddd"; x.fillRect(cx, cy, cell, cell);
      }
      if (captions) {
        x.fillStyle = "#000"; x.globalAlpha = 0.75; x.font = `${Math.round(capH * 0.55)}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
        let t = files[i].name; while (x.measureText(t).width > cell && t.length > 4) t = `${t.slice(0, -4)}…`;
        x.fillText(t, cx + cell / 2, cy + cell + capH / 2); x.globalAlpha = 1;
      }
    }
    return canvasToBlob(c, fmt, 0.9);
  });
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["raster", "svg"]} accept="image/*" label="images" multiple hideList />
      {files.length > 0 && (
        <>
          <SortableFiles files={files} onChange={setFiles} />
          <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3">
            <Slider label="Columns" value={cols} min={1} max={12} onChange={setCols} />
            <Slider label="Thumbnail size" value={cell} min={80} max={800} step={10} onChange={setCell} format={(v) => `${v}px`} />
            <Slider label="Spacing" value={gap} min={0} max={60} onChange={setGap} format={(v) => `${v}px`} />
            <ColourInput label="Background" value={bg} onChange={setBg} />
            <Segmented label="Fit" value={fit} onChange={setFit} options={[{ value: "contain", label: "Whole image" }, { value: "cover", label: "Fill square" }]} />
            <Segmented label="Format" value={fmt} onChange={setFmt} options={[{ value: "image/jpeg", label: "JPG" }, { value: "image/png", label: "PNG" }]} />
            <Checkbox label="File name captions" checked={captions} onChange={setCaptions} />
          </div>
          <Button variant="primary" size="lg" onClick={make} disabled={job.running}><LayoutGrid /> Create contact sheet</Button>
          <JobStatus state={job.state} onCancel={job.cancel} />
          {job.state.status === "done" && url && <><ResultCard name={`contact-sheet.${fmt === "image/png" ? "png" : "jpg"}`} blob={job.state.result} /><img src={url} alt="Contact sheet" className="w-full rounded-lg border border-border" /></>}
        </>
      )}
    </div>
  );
}
