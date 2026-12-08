"use client";
import * as React from "react";
import { Scissors } from "lucide-react";
import { canvasToBlob, ctx2d, loadImage, makeCanvas, MIME_EXT } from "@/lib/processors/image/canvas";
import { resolveFormat } from "@/lib/processors/image/ops";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/field";
import { JobStatus } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { useObjectUrl } from "@/hooks/use-object-url";
import { downloadAsZip, downloadBlob } from "@/lib/files/download";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function ImageSplitEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [rows, setRows] = React.useState(1);
  const [cols, setCols] = React.useState(3);
  const url = useObjectUrl(files[0]);
  const job = useJob<{ name: string; blob: Blob; url: string }[]>();
  const split = () => job.run(async ({ progress, signal }) => {
    const img = await loadImage(files[0]);
    const fmt = resolveFormat("keep", files[0].type);
    const out = [];
    try {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        if (signal.aborted) throw new DOMException("Aborted", "AbortError");
        const x0 = Math.round((c * img.width) / cols), x1 = Math.round(((c + 1) * img.width) / cols);
        const y0 = Math.round((r * img.height) / rows), y1 = Math.round(((r + 1) * img.height) / rows);
        const cv = makeCanvas(x1 - x0, y1 - y0);
        ctx2d(cv).drawImage(img.source, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
        const blob = await canvasToBlob(cv, fmt, 0.95);
        out.push({ name: `${baseName(files[0].name)}-r${r + 1}-c${c + 1}.${MIME_EXT[fmt]}`, blob, url: URL.createObjectURL(blob) });
        progress(out.length / (rows * cols));
      }
    } finally { img.close(); }
    return out;
  });
  const tiles = job.state.status === "done" ? job.state.result : [];
  React.useEffect(() => () => tiles.forEach((t) => URL.revokeObjectURL(t.url)), [tiles]);
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["raster"]} accept="image/*" label="an image" />
      {files[0] && url && (
        <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
          <div className="relative mx-auto inline-block">
            <img src={url} alt="To split" className="block max-h-[60vh] max-w-full rounded border border-border" />
            <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${cols},1fr)`, gridTemplateRows: `repeat(${rows},1fr)` }}>{Array.from({ length: rows * cols }).map((_, i) => <div key={i} className="border border-white/80 outline outline-1 outline-black/30" />)}</div>
          </div>
          <div className="space-y-4">
            <Slider label="Columns" value={cols} min={1} max={12} onChange={setCols} />
            <Slider label="Rows" value={rows} min={1} max={12} onChange={setRows} />
            <div className="flex flex-wrap gap-1">{[[1, 3, "3 across (carousel)"], [3, 3, "3×3 grid"], [2, 2, "2×2"], [1, 2, "Halves"]].map(([r, c, l]) => <Button key={String(l)} size="sm" variant="outline" onClick={() => { setRows(r as number); setCols(c as number); }}>{l}</Button>)}</div>
            <Button variant="primary" onClick={split} disabled={job.running}><Scissors /> Split into {rows * cols} tiles</Button>
            <JobStatus state={job.state} />
          </div>
        </div>
      )}
      {tiles.length > 0 && (
        <div className="space-y-2">
          <Button variant="primary" onClick={() => downloadAsZip(tiles, `${baseName(files[0].name)}-tiles.zip`)}>Download all as ZIP</Button>
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(cols, 6)}, minmax(0,1fr))` }}>
            {tiles.map((t) => <button key={t.name} onClick={() => downloadBlob(t.blob, t.name)} className="overflow-hidden rounded border border-border hover:ring-2 hover:ring-accent" title={`Download ${t.name}`}><img src={t.url} alt={t.name} className="w-full" /></button>)}
          </div>
        </div>
      )}
    </div>
  );
}
