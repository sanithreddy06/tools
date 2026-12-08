"use client";
import * as React from "react";
import { Scissors } from "lucide-react";
import { loadPdf, parsePageRanges } from "@/lib/processors/pdf/core";
import { splitPdf } from "@/lib/processors/pdf/ops";
import { FileDrop } from "@/components/upload/file-drop";
import { PdfLoadState, usePdfjs } from "@/components/pdf/pdf-bits";
import { Button } from "@/components/ui/button";
import { Input, Label, Segmented } from "@/components/ui/field";
import { NumField, num } from "@/components/tools/calc-bits";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { downloadAsZip } from "@/lib/files/download";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function PdfSplitEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const pdf = usePdfjs(files[0]);
  const n = pdf.doc?.numPages ?? 0;
  const [mode, setMode] = React.useState<"each" | "every" | "ranges">("each");
  const [every, setEvery] = React.useState("2");
  const [ranges, setRanges] = React.useState("1-3, 4-6");
  const job = useJob<{ name: string; blob: Blob }[]>();
  let groups: number[][] = [], err = "";
  try {
    if (n) {
      if (mode === "each") groups = Array.from({ length: n }, (_, i) => [i]);
      else if (mode === "every") { const k = Math.floor(num(every)); if (!(k >= 1)) throw new Error("Enter a whole number of pages."); for (let i = 0; i < n; i += k) groups.push(Array.from({ length: Math.min(k, n - i) }, (_, j) => i + j)); }
      else groups = ranges.split(/[,;\n]+/).map((r) => r.trim()).filter(Boolean).map((r) => parsePageRanges(r, n, true));
    }
  } catch (e) { err = (e as Error).message; }
  const base = files[0] ? baseName(files[0].name) : "document";
  const run = () => job.run(async ({ progress, signal }) => {
    const doc = await loadPdf(files[0], { password: pdf.password });
    const blobs = await splitPdf(doc, groups, signal, (i) => progress(i / groups.length, `Creating part ${i + 1} of ${groups.length}`));
    const label = (g: number[]) => (g.length === 1 ? `page-${g[0] + 1}` : `pages-${g[0] + 1}-${g[g.length - 1] + 1}`);
    return blobs.map((blob, i) => ({ name: `${base}-${label(groups[i])}.pdf`, blob }));
  });
  const res = job.state.status === "done" ? job.state.result : null;
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["pdf"]} accept="application/pdf,.pdf" label="a PDF" />
      <PdfLoadState state={pdf} />
      {n > 0 && (
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          <p className="text-sm text-fg-muted">{n} pages</p>
          <Segmented label="Split mode" value={mode} onChange={setMode} options={[{ value: "each", label: "Every page" }, { value: "every", label: "Every N pages" }, { value: "ranges", label: "Custom ranges" }]} />
          {mode === "every" && <NumField className="max-w-40" label="Pages per file" value={every} onChange={setEvery} />}
          {mode === "ranges" && <div className="space-y-1.5"><Label htmlFor="sr">Ranges — each range becomes one file</Label><Input id="sr" value={ranges} onChange={(e) => setRanges(e.target.value)} placeholder="1-3, 4-6, 7, 8-" /><p className="text-xs text-fg-muted">Separate files with commas. Each part is a page or a range such as 4-6; “8-” means 8 to the end.</p></div>}
          {err ? <p className="text-sm text-danger">{err}</p> : <p className="text-sm">This creates <b>{groups.length}</b> PDF{groups.length === 1 ? "" : "s"}.</p>}
          <Button variant="primary" onClick={run} disabled={!!err || !groups.length || job.running}><Scissors /> Split PDF</Button>
          <JobStatus state={job.state} onCancel={job.cancel} />
        </div>
      )}
      {res && (
        <div className="space-y-2">
          {res.length > 1 && <Button variant="primary" onClick={() => downloadAsZip(res, `${base}-split.zip`)}>Download all ({res.length}) as ZIP</Button>}
          <div className="max-h-96 space-y-2 overflow-auto">{res.map((r) => <ResultCard key={r.name} name={r.name} blob={r.blob} />)}</div>
        </div>
      )}
    </div>
  );
}
