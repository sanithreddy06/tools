"use client";
import * as React from "react";
import { FileDown, ArrowDownAZ } from "lucide-react";
import { imagesToPdf, type ImagesToPdfOpts } from "@/lib/processors/pdf/images";
import { FileDrop } from "@/components/upload/file-drop";
import { SortableFiles } from "@/components/upload/sortable-files";
import { Button } from "@/components/ui/button";
import { Label, Select, Slider } from "@/components/ui/field";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import type { EngineProps } from "./types";

export default function ImageToPdfEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [o, setO] = React.useState<ImagesToPdfOpts>({ pageSize: "A4", orientation: "auto", marginMm: 10, fit: "contain", jpegQuality: 0.92 });
  const job = useJob<Blob>();
  const run = () => job.run(({ progress, signal }) => imagesToPdf(files, o, (i) => progress(i / files.length, `Adding image ${i + 1} of ${files.length}`), signal));
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["raster", "svg"]} accept="image/*" label="images" multiple hideList />
      {files.length > 0 && (
        <>
          <div className="flex items-center justify-between"><p className="text-sm text-fg-muted">Drag to set the page order.</p>
            <Button size="sm" variant="ghost" onClick={() => setFiles([...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })))}><ArrowDownAZ /> Sort by name</Button></div>
          <SortableFiles files={files} onChange={setFiles} />
          <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5"><Label htmlFor="ip-s">Page size</Label><Select id="ip-s" value={o.pageSize} onChange={(e) => setO({ ...o, pageSize: e.target.value as ImagesToPdfOpts["pageSize"] })}><option value="fit">Same as image</option><option value="A4">A4</option><option value="Letter">US Letter</option><option value="Legal">US Legal</option><option value="A3">A3</option><option value="A5">A5</option></Select></div>
            {o.pageSize !== "fit" && <div className="space-y-1.5"><Label htmlFor="ip-o">Orientation</Label><Select id="ip-o" value={o.orientation} onChange={(e) => setO({ ...o, orientation: e.target.value as ImagesToPdfOpts["orientation"] })}><option value="auto">Automatic (per image)</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></Select></div>}
            {o.pageSize !== "fit" && <div className="space-y-1.5"><Label htmlFor="ip-f">Image fit</Label><Select id="ip-f" value={o.fit} onChange={(e) => setO({ ...o, fit: e.target.value as ImagesToPdfOpts["fit"] })}><option value="contain">Fit inside margins</option><option value="cover">Fill page (crop)</option><option value="stretch">Stretch</option></Select></div>}
            <Slider label="Margin" value={o.marginMm} min={0} max={40} onChange={(v) => setO({ ...o, marginMm: v })} format={(v) => `${v} mm`} />
          </div>
          <Button variant="primary" size="lg" onClick={run} disabled={job.running}><FileDown /> Create PDF</Button>
          <JobStatus state={job.state} onCancel={job.cancel} />
          {job.state.status === "done" && <ResultCard name="images.pdf" blob={job.state.result} originalSize={files.reduce((s, f) => s + f.size, 0)} />}
          <p className="text-xs text-fg-muted">JPG and PNG files are embedded without re-compression. Other formats (WebP, AVIF, GIF, SVG…) are converted to PNG first.</p>
        </>
      )}
    </div>
  );
}
