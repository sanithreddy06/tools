"use client";
import * as React from "react";
import { Crop } from "lucide-react";
import { loadPdf, parsePageRanges, PT_PER_MM } from "@/lib/processors/pdf/core";
import { cropPdf } from "@/lib/processors/pdf/ops";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { PageThumb } from "@/components/pdf/pdf-bits";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Slider } from "@/components/ui/field";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function PdfCropEngine(_: EngineProps) {
  const job = useJob<Blob>();
  const { file, pdf, input } = usePdfInput(job.reset);
  const n = pdf.doc?.numPages ?? 0;
  const [m, setM] = React.useState({ top: 15, right: 15, bottom: 15, left: 15 });
  const [linked, setLinked] = React.useState(true);
  const [pages, setPages] = React.useState("all");
  const [size, setSize] = React.useState<{ w: number; h: number } | null>(null);
  React.useEffect(() => { pdf.doc?.getPage(1).then((p) => { const v = p.getViewport({ scale: 1 }); setSize({ w: v.width, h: v.height }); }); }, [pdf.doc]);
  const setSide = (k: keyof typeof m, v: number) => setM(linked ? { top: v, right: v, bottom: v, left: v } : { ...m, [k]: v });
  let sel: number[] = [], err = "";
  try { if (n) sel = parsePageRanges(pages, n); } catch (e) { err = (e as Error).message; }
  const run = () => job.run(async () => cropPdf(await loadPdf(file!, { password: pdf.password }), { top: m.top * PT_PER_MM, right: m.right * PT_PER_MM, bottom: m.bottom * PT_PER_MM, left: m.left * PT_PER_MM }, sel));
  const W = 220, H = size ? (W * size.h) / size.w : 300, mm = size ? W / (size.w / PT_PER_MM) : 1;
  return (
    <div className="space-y-4">
      {input}
      {pdf.doc && size && (
        <div className="grid gap-4 md:grid-cols-[auto_1fr]">
          <div className="relative" style={{ width: W, height: H }}>
            <PageThumb doc={pdf.doc} index={0} width={W} className="absolute inset-0" />
            <div className="pointer-events-none absolute border-2 border-dashed border-accent shadow-[0_0_0_999px_rgba(0,0,0,0.35)]" style={{ top: m.top * mm, right: m.right * mm, bottom: m.bottom * mm, left: m.left * mm }} />
          </div>
          <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
            <p className="text-sm text-fg-muted">Page 1 is {Math.round(size.w / PT_PER_MM)} × {Math.round(size.h / PT_PER_MM)} mm.</p>
            <Checkbox label="Same margin on all sides" checked={linked} onChange={setLinked} />
            <div className="grid gap-4 sm:grid-cols-2">
              {(["top", "bottom", "left", "right"] as const).filter((k) => !linked || k === "top").map((k) => <Slider key={k} label={linked ? "Trim all sides" : `Trim ${k}`} value={m[k]} min={0} max={Math.floor(Math.min(size.w, size.h) / PT_PER_MM / 2.2)} onChange={(v) => setSide(k, v)} format={(v) => `${v} mm`} />)}
            </div>
            <div className="max-w-xs space-y-1.5"><Label htmlFor="cp-p">Pages (of {n})</Label><Input id="cp-p" value={pages} onChange={(e) => setPages(e.target.value)} />{err && <p className="text-xs text-danger">{err}</p>}</div>
            <Button variant="primary" onClick={run} disabled={!!err || job.running}><Crop /> Crop pages</Button>
            <JobStatus state={job.state} />
            <p className="text-xs text-fg-muted">Cropping sets the visible area (crop box). The hidden content is still inside the file, so don&apos;t use this to remove sensitive information.</p>
          </div>
        </div>
      )}
      {job.state.status === "done" && file && <ResultCard name={`${baseName(file.name)}-cropped.pdf`} blob={job.state.result} originalSize={file.size} />}
    </div>
  );
}
