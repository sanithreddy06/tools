"use client";
import * as React from "react";
import { Ruler } from "lucide-react";
import { loadPdf, PAGE_SIZES, PT_PER_MM } from "@/lib/processors/pdf/core";
import { changePageSize } from "@/lib/processors/pdf/ops";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/field";
import { NumField, num } from "@/components/tools/calc-bits";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function PdfPageSizeEngine(_: EngineProps) {
  const job = useJob<Blob>();
  const { file, pdf, input, ready } = usePdfInput(job.reset);
  const [size, setSize] = React.useState("A4");
  const [cw, setCw] = React.useState("210"); const [ch, setCh] = React.useState("297");
  const [orientation, setOrientation] = React.useState<"auto" | "portrait" | "landscape">("auto");
  const [fit, setFit] = React.useState<"fit" | "fill" | "stretch">("fit");
  const target: [number, number] = size === "custom" ? [num(cw) * PT_PER_MM, num(ch) * PT_PER_MM] : PAGE_SIZES[size];
  const ok = target.every((v) => v >= 50 && v <= 14400);
  const run = () => job.run(async () => changePageSize(await loadPdf(file!, { password: pdf.password }), target, { orientation, fit }));
  return (
    <div className="space-y-4">
      {input}
      {ready && (
        <div className="grid max-w-3xl gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-3">
          <div className="space-y-1.5"><Label htmlFor="ps-s">Target size</Label><Select id="ps-s" value={size} onChange={(e) => setSize(e.target.value)}>{Object.keys(PAGE_SIZES).map((k) => <option key={k} value={k}>{k} ({Math.round(PAGE_SIZES[k][0] / PT_PER_MM)}×{Math.round(PAGE_SIZES[k][1] / PT_PER_MM)} mm)</option>)}<option value="custom">Custom…</option></Select></div>
          <div className="space-y-1.5"><Label htmlFor="ps-o">Orientation</Label><Select id="ps-o" value={orientation} onChange={(e) => setOrientation(e.target.value as typeof orientation)}><option value="auto">Match each page</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></Select></div>
          <div className="space-y-1.5"><Label htmlFor="ps-f">Scaling</Label><Select id="ps-f" value={fit} onChange={(e) => setFit(e.target.value as typeof fit)}><option value="fit">Fit (keep everything)</option><option value="fill">Fill (may crop edges)</option><option value="stretch">Stretch (distorts)</option></Select></div>
          {size === "custom" && <><NumField label="Width" value={cw} onChange={setCw} suffix="mm" /><NumField label="Height" value={ch} onChange={setCh} suffix="mm" /></>}
          <div className="sm:col-span-3"><Button variant="primary" onClick={run} disabled={!ok || job.running}><Ruler /> Resize pages</Button></div>
          <JobStatus state={job.state} className="sm:col-span-3" />
          <p className="text-xs text-fg-muted sm:col-span-3">Each page is embedded and scaled onto a new page. Links and form fields from the original are not kept.</p>
        </div>
      )}
      {job.state.status === "done" && file && <ResultCard name={`${baseName(file.name)}-${size.toLowerCase()}.pdf`} blob={job.state.result} originalSize={file.size} />}
    </div>
  );
}
