"use client";
import * as React from "react";
import { Images } from "lucide-react";
import { parsePageRanges, renderPage } from "@/lib/processors/pdf/core";
import { canvasToBlob } from "@/lib/processors/image/canvas";
import { FileDrop } from "@/components/upload/file-drop";
import { PdfLoadState, usePdfjs } from "@/components/pdf/pdf-bits";
import { Button } from "@/components/ui/button";
import { Input, Label, Segmented, Slider } from "@/components/ui/field";
import { JobStatus } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { downloadAsZip, downloadBlob } from "@/lib/files/download";
import { baseName, formatBytes } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

export default function PdfToImageEngine({ tool }: EngineProps) {
  const [fmt, setFmt] = React.useState<"jpeg" | "png" | "webp">(cfg(tool, "format", "jpeg") as "jpeg");
  const [files, setFiles] = React.useState<File[]>([]);
  const pdf = usePdfjs(files[0]);
  const n = pdf.doc?.numPages ?? 0;
  const [dpi, setDpi] = React.useState(150);
  const [q, setQ] = React.useState(88);
  const [pages, setPages] = React.useState("all");
  const job = useJob<{ name: string; blob: Blob; url: string }[]>();
  let sel: number[] = [], err = "";
  try { if (n) sel = parsePageRanges(pages, n); } catch (e) { err = (e as Error).message; }
  const base = files[0] ? baseName(files[0].name) : "page";
  const run = () => job.run(async ({ progress, signal }) => {
    const out = [];
    for (let k = 0; k < sel.length; k++) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      progress(k / sel.length, `Rendering page ${sel[k] + 1} (${k + 1} of ${sel.length})`);
      const page = await pdf.doc!.getPage(sel[k] + 1);
      const c = await renderPage(page, dpi / 72);
      page.cleanup();
      const blob = await canvasToBlob(c, `image/${fmt}`, fmt === "png" ? undefined : q / 100);
      c.width = c.height = 0;
      out.push({ name: `${base}-page-${String(sel[k] + 1).padStart(String(n).length, "0")}.${fmt === "jpeg" ? "jpg" : fmt}`, blob, url: URL.createObjectURL(blob) });
    }
    return out;
  });
  const res = React.useMemo(() => (job.state.status === "done" ? job.state.result : []), [job.state]);
  React.useEffect(() => () => res.forEach((r) => URL.revokeObjectURL(r.url)), [res]);
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["pdf"]} accept="application/pdf,.pdf" label="a PDF" />
      <PdfLoadState state={pdf} />
      {n > 0 && (
        <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Segmented label="Format" value={fmt} onChange={setFmt} options={[{ value: "jpeg", label: "JPG" }, { value: "png", label: "PNG" }, { value: "webp", label: "WebP" }]} className="self-end" />
          <Slider label="Resolution" value={dpi} min={36} max={600} step={6} onChange={setDpi} format={(v) => `${v} DPI`} />
          {fmt !== "png" && <Slider label="Quality" value={q} min={30} max={100} onChange={setQ} format={(v) => `${v}%`} />}
          <div className="space-y-1.5"><Label htmlFor="pi-p">Pages (of {n})</Label><Input id="pi-p" value={pages} onChange={(e) => setPages(e.target.value)} placeholder="all, 1-3, 5" />{err && <p className="text-xs text-danger">{err}</p>}</div>
          <div className="sm:col-span-full flex flex-wrap items-center gap-3"><Button variant="primary" onClick={run} disabled={!!err || !sel.length || job.running}><Images /> Convert {sel.length} page{sel.length === 1 ? "" : "s"}</Button>
            <span className="text-xs text-fg-muted">150 DPI suits screens; 300 DPI suits printing.</span></div>
          <JobStatus state={job.state} onCancel={job.cancel} className="sm:col-span-full" />
        </div>
      )}
      {res.length > 0 && (
        <div className="space-y-3">
          {res.length > 1 && <Button variant="primary" onClick={() => downloadAsZip(res, `${base}-images.zip`)}>Download all as ZIP ({formatBytes(res.reduce((s, r) => s + r.blob.size, 0))})</Button>}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
            {res.map((r) => <button key={r.name} className="space-y-1 rounded-lg border border-border bg-surface p-2 text-left hover:border-accent" onClick={() => downloadBlob(r.blob, r.name)} title={`Download ${r.name}`}><img src={r.url} alt={r.name} className="w-full border border-border" /><p className="truncate text-xs">{r.name}</p><p className="text-[11px] text-fg-muted">{formatBytes(r.blob.size)} · click to download</p></button>)}
          </div>
        </div>
      )}
    </div>
  );
}
