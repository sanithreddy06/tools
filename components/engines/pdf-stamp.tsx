"use client";
import * as React from "react";
import { Stamp } from "lucide-react";
import { loadPdf, parsePageRanges } from "@/lib/processors/pdf/core";
import { stampPdf, type StampOpts } from "@/lib/processors/pdf/ops";
import { parseColour } from "@/lib/processors/colour/colour";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { PageThumb } from "@/components/pdf/pdf-bits";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Select, Slider } from "@/components/ui/field";
import { ColourInput } from "@/components/tools/colour-input";
import { NumField, num } from "@/components/tools/calc-bits";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

const FORMATS = ["{n}", "Page {n}", "Page {n} of {total}", "{n} / {total}", "- {n} -"];

export default function PdfStampEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "numbers") as "numbers" | "watermark";
  const job = useJob<Blob>();
  const { file, pdf, input } = usePdfInput(job.reset);
  const n = pdf.doc?.numPages ?? 0;
  const [text, setText] = React.useState(mode === "numbers" ? "Page {n} of {total}" : "CONFIDENTIAL");
  const [pos, setPos] = React.useState<StampOpts["position"]>(mode === "numbers" ? "bc" : "center");
  const [size, setSize] = React.useState(mode === "numbers" ? 10 : 60);
  const [colour, setColour] = React.useState(mode === "numbers" ? "#333333" : "#c0392b");
  const [opacity, setOpacity] = React.useState(mode === "numbers" ? 100 : 25);
  const [angle, setAngle] = React.useState(45);
  const [start, setStart] = React.useState("1");
  const [margin, setMargin] = React.useState(10);
  const [pages, setPages] = React.useState("all");
  const [skipFirst, setSkipFirst] = React.useState(false);
  let sel: number[] = [], err = "";
  try { if (n) sel = parsePageRanges(pages, n); } catch (e) { err = (e as Error).message; }
  const run = () => job.run(async () => {
    const c = parseColour(colour) ?? { r: 0, g: 0, b: 0, a: 1 };
    const doc = await loadPdf(file!, { password: pdf.password });
    return stampPdf(doc, { mode, text, start: Math.floor(num(start)) || 1, position: pos, size, colour: [c.r / 255, c.g / 255, c.b / 255], opacity: opacity / 100, angle, marginPt: margin * 2.835, pages: sel, skipFirst });
  });
  return (
    <div className="space-y-4">
      {input}
      {n > 0 && (
        <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
          <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2">
            {mode === "numbers" ? (
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="st-f">Format</Label>
                <div className="flex gap-2"><Select aria-label="Preset format" value={FORMATS.includes(text) ? text : ""} onChange={(e) => e.target.value && setText(e.target.value)} className="w-48"><option value="">Custom…</option>{FORMATS.map((f) => <option key={f} value={f}>{f.replace("{n}", "3").replace("{total}", String(n))}</option>)}</Select>
                  <Input id="st-f" value={text} onChange={(e) => setText(e.target.value)} /></div>
                <p className="text-xs text-fg-muted">Use {"{n}"} for the page number and {"{total}"} for the page count.</p></div>
            ) : <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="st-t">Watermark text</Label><Input id="st-t" value={text} onChange={(e) => setText(e.target.value)} maxLength={120} /><p className="text-xs text-fg-muted">Standard PDF fonts cover Latin characters only.</p></div>}
            <div className="space-y-1.5"><Label htmlFor="st-p">Position</Label>
              <Select id="st-p" value={pos} onChange={(e) => setPos(e.target.value as StampOpts["position"])}>
                {mode === "watermark" && <option value="center">Centre (diagonal)</option>}
                <option value="tl">Top left</option><option value="tc">Top centre</option><option value="tr">Top right</option><option value="bl">Bottom left</option><option value="bc">Bottom centre</option><option value="br">Bottom right</option>
              </Select></div>
            <ColourInput label="Colour" value={colour} onChange={setColour} />
            <Slider label="Font size" value={size} min={6} max={mode === "numbers" ? 36 : 150} onChange={setSize} format={(v) => `${v} pt`} />
            <Slider label="Opacity" value={opacity} min={5} max={100} onChange={setOpacity} format={(v) => `${v}%`} />
            {mode === "watermark" && pos === "center" && <Slider label="Angle" value={angle} min={-90} max={90} onChange={setAngle} format={(v) => `${v}°`} />}
            {pos !== "center" && <Slider label="Margin" value={margin} min={2} max={50} onChange={setMargin} format={(v) => `${v} mm`} />}
            {mode === "numbers" && <NumField label="Start at" value={start} onChange={setStart} />}
            <div className="space-y-1.5"><Label htmlFor="st-r">Pages (of {n})</Label><Input id="st-r" value={pages} onChange={(e) => setPages(e.target.value)} />{err && <p className="text-xs text-danger">{err}</p>}</div>
            {mode === "numbers" && <Checkbox label="Skip the first page (cover)" checked={skipFirst} onChange={setSkipFirst} />}
            <div className="sm:col-span-2"><Button variant="primary" onClick={run} disabled={!!err || !text.trim() || job.running}><Stamp /> {mode === "numbers" ? "Add page numbers" : "Add watermark"}</Button></div>
            <JobStatus state={job.state} className="sm:col-span-2" />
          </div>
          {pdf.doc && <PageThumb doc={pdf.doc} index={0} width={200} className="rounded-lg border border-border bg-surface-2 p-2" />}
        </div>
      )}
      {job.state.status === "done" && file && <ResultCard name={`${baseName(file.name)}-${mode === "numbers" ? "numbered" : "watermarked"}.pdf`} blob={job.state.result} originalSize={file.size} />}
    </div>
  );
}
