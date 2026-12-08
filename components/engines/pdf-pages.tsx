"use client";
import * as React from "react";
import { useDerivedState } from "@/hooks/use-derived-state";
import { Check, RotateCcw, RotateCw, ArrowDownUp } from "lucide-react";
import { loadPdf, parsePageRanges } from "@/lib/processors/pdf/core";
import { duplicatePages, insertBlankPages, pickPages, rotatePages } from "@/lib/processors/pdf/ops";
import { FileDrop } from "@/components/upload/file-drop";
import { PageThumb, PdfLoadState, usePdfjs } from "@/components/pdf/pdf-bits";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import { cn } from "@/lib/utils/cn";
import { cfg, type EngineProps } from "./types";

const COPY: Record<string, { action: string; hint: string; suffix: string }> = {
  rotate: { action: "Apply rotation", hint: "Rotate pages individually with the buttons on each page, or rotate everything at once.", suffix: "rotated" },
  reorder: { action: "Save new order", hint: "Drag pages into the order you want (or use the arrow buttons).", suffix: "reordered" },
  delete: { action: "Delete selected pages", hint: "Click the pages you want to remove.", suffix: "edited" },
  extract: { action: "Extract selected pages", hint: "Click the pages you want to keep in the new PDF.", suffix: "extract" },
  blank: { action: "Insert blank pages", hint: "Click the pages that should be followed by a blank page.", suffix: "with-blanks" },
  duplicate: { action: "Duplicate selected pages", hint: "Click the pages to copy. Each copy goes right after its original.", suffix: "duplicated" },
};

export default function PdfPagesEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "rotate");
  const [files, setFiles] = React.useState<File[]>([]);
  const pdf = usePdfjs(files[0]);
  const n = pdf.doc?.numPages ?? 0;
  // Per-document state resets whenever a different PDF loads.
  const [sel, setSel] = useDerivedState(pdf.doc, () => new Set<number>());
  const [rot, setRot] = useDerivedState(pdf.doc, () => Array<number>(n).fill(0));
  const [order, setOrder] = useDerivedState(pdf.doc, () => Array.from({ length: n }, (_, i) => i));
  const [range, setRange] = useDerivedState(pdf.doc, () => "");
  const [rangeErr, setRangeErr] = React.useState("");
  const [dragI, setDragI] = React.useState<number | null>(null);
  const job = useJob<Blob>();
  const pickFiles = (fs: File[]) => { job.reset(); setFiles(fs); };
  const selectable = mode !== "rotate" && mode !== "reorder";
  const toggle = (i: number) => { const x = new Set(sel); if (x.has(i)) x.delete(i); else x.add(i); setSel(x); setRange(fmtRanges([...x])); };
  const applyRange = (v: string) => {
    setRange(v);
    try { setSel(new Set(parsePageRanges(v, n))); setRangeErr(""); } catch (e) { setRangeErr((e as Error).message); }
  };
  const move = (from: number, to: number) => { if (to < 0 || to >= n) return; setOrder((o) => { const x = o.slice(); const [p] = x.splice(from, 1); x.splice(to, 0, p); return x; }); };

  const run = () => job.run(async () => {
    const doc = await loadPdf(files[0], { password: pdf.password });
    const s = [...sel].sort((a, b) => a - b);
    switch (mode) {
      case "rotate": return rotatePages(doc, new Map(rot.map((r, i) => [i, r] as [number, number]).filter(([, r]) => r % 360)));
      case "reorder": return pickPages(doc, order);
      case "delete":
        if (s.length === n) throw new Error("You can't delete every page. Leave at least one.");
        return pickPages(doc, Array.from({ length: n }, (_, i) => i).filter((i) => !sel.has(i)));
      case "extract": return pickPages(doc, s);
      case "blank": return insertBlankPages(doc, s);
      default: return duplicatePages(doc, s);
    }
  });
  const disabled = job.running || (selectable && sel.size === 0) || (mode === "rotate" && rot.every((r) => r % 360 === 0)) || (mode === "reorder" && order.every((v, i) => v === i));
  const c = COPY[mode];

  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={pickFiles} kinds={["pdf"]} accept="application/pdf,.pdf" label="a PDF" />
      <PdfLoadState state={pdf} />
      {pdf.doc && (
        <>
          <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-3">
            <p className="w-full text-sm text-fg-muted">{c.hint} {n} pages.</p>
            {selectable && (
              <div className="space-y-1"><Label htmlFor="pr">Pages</Label><Input id="pr" value={range} onChange={(e) => applyRange(e.target.value)} placeholder="e.g. 1-3, 5, even" className="h-8 w-56" /></div>
            )}
            {selectable && <><Button size="sm" variant="outline" onClick={() => applyRange("all")}>Select all</Button><Button size="sm" variant="ghost" onClick={() => applyRange("")}>Clear</Button></>}
            {mode === "rotate" && <><Button size="sm" variant="outline" onClick={() => setRot((r) => r.map((x) => x - 90))}><RotateCcw /> All left</Button><Button size="sm" variant="outline" onClick={() => setRot((r) => r.map((x) => x + 90))}><RotateCw /> All right</Button><Button size="sm" variant="ghost" onClick={() => setRot(Array(n).fill(0))}>Reset</Button></>}
            {mode === "reorder" && <><Button size="sm" variant="outline" onClick={() => setOrder((o) => [...o].reverse())}><ArrowDownUp /> Reverse</Button><Button size="sm" variant="ghost" onClick={() => setOrder(Array.from({ length: n }, (_, i) => i))}>Reset</Button></>}
            {rangeErr && <p className="w-full text-sm text-danger">{rangeErr}</p>}
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
            {(mode === "reorder" ? order : Array.from({ length: n }, (_, i) => i)).map((pi, pos) => {
              const on = sel.has(pi);
              return (
                <div key={pi}
                  draggable={mode === "reorder"}
                  onDragStart={() => setDragI(pos)} onDragOver={(e) => { if (mode !== "reorder") return; e.preventDefault(); if (dragI !== null && dragI !== pos) { move(dragI, pos); setDragI(pos); } }} onDragEnd={() => setDragI(null)}
                  className={cn("group relative flex flex-col items-center gap-1 rounded-lg border p-2", on ? (mode === "delete" ? "border-danger bg-danger-soft" : "border-accent bg-accent-soft") : "border-border bg-surface", mode === "reorder" && "cursor-grab", dragI === pos && "opacity-50")}>
                  <button type="button" className="contents" onClick={() => selectable && toggle(pi)} aria-pressed={selectable ? on : undefined} aria-label={`Page ${pi + 1}`}>
                    <PageThumb doc={pdf.doc!} index={pi} width={130} rotation={rot[pi] ?? 0} className="h-44" />
                  </button>
                  {on && <span className={cn("absolute right-2 top-2 grid size-6 place-items-center rounded-full text-white", mode === "delete" ? "bg-danger" : "bg-accent")}><Check className="size-4" /></span>}
                  <div className="flex w-full items-center justify-between text-xs text-fg-muted">
                    <span>{mode === "reorder" ? `${pos + 1} · was ${pi + 1}` : `Page ${pi + 1}`}</span>
                    {mode === "rotate" && <span className="flex"><Button size="icon-sm" variant="ghost" aria-label={`Rotate page ${pi + 1} left`} onClick={() => setRot((r) => r.map((x, j) => (j === pi ? x - 90 : x)))}><RotateCcw /></Button><Button size="icon-sm" variant="ghost" aria-label={`Rotate page ${pi + 1} right`} onClick={() => setRot((r) => r.map((x, j) => (j === pi ? x + 90 : x)))}><RotateCw /></Button></span>}
                    {mode === "reorder" && <span className="flex"><Button size="icon-sm" variant="ghost" aria-label="Move earlier" onClick={() => move(pos, pos - 1)}>←</Button><Button size="icon-sm" variant="ghost" aria-label="Move later" onClick={() => move(pos, pos + 1)}>→</Button></span>}
                  </div>
                </div>
              );
            })}
          </div>
          {mode === "delete" && sel.size === n && <Alert tone="warning">Every page is selected. Leave at least one page.</Alert>}
          <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface/95 p-3 shadow-lg backdrop-blur">
            <Button variant="primary" onClick={run} disabled={disabled}>{c.action}{selectable && sel.size ? ` (${sel.size})` : ""}</Button>
            <JobStatus state={job.state} className="flex-1" />
          </div>
          {job.state.status === "done" && <ResultCard name={`${baseName(files[0].name)}-${c.suffix}.pdf`} blob={job.state.result} originalSize={files[0].size} />}
        </>
      )}
    </div>
  );
}

function fmtRanges(xs: number[]): string {
  const s = [...xs].sort((a, b) => a - b).map((x) => x + 1);
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    out.push(j > i ? `${s[i]}-${s[j]}` : `${s[i]}`);
    i = j;
  }
  return out.join(", ");
}
