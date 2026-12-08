"use client";
import * as React from "react";
import { diffWords, diffLines } from "diff";
import { openPdfjs } from "@/lib/processors/pdf/core";
import { extractText } from "@/lib/processors/pdf/text";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/field";
import { Stat } from "@/components/ui/panel";
import { JobStatus } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import type { EngineProps } from "./types";

export default function PdfCompareEngine(_: EngineProps) {
  const [a, setA] = React.useState<File[]>([]);
  const [b, setB] = React.useState<File[]>([]);
  const [gran, setGran] = React.useState<"words" | "lines">("words");
  const job = useJob<{ ta: string; tb: string; pa: number; pb: number }>();
  const run = () => job.run(async ({ progress }) => {
    progress(0.1, "Reading first PDF");
    const da = await openPdfjs(a[0]); const ta = (await extractText(da)).join("\n\n");
    progress(0.5, "Reading second PDF");
    const db = await openPdfjs(b[0]); const tb = (await extractText(db)).join("\n\n");
    const r = { ta, tb, pa: da.numPages, pb: db.numPages };
    void da.loadingTask.destroy(); void db.loadingTask.destroy();
    return r;
  });
  const res = job.state.status === "done" ? job.state.result : null;
  const parts = React.useMemo(() => (res ? (gran === "words" ? diffWords(res.ta, res.tb) : diffLines(res.ta, res.tb)) : []), [res, gran]);
  const added = parts.filter((p) => p.added).reduce((s, p) => s + p.value.split(/\s+/).filter(Boolean).length, 0);
  const removed = parts.filter((p) => p.removed).reduce((s, p) => s + p.value.split(/\s+/).filter(Boolean).length, 0);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1"><p className="text-sm font-medium">Original PDF</p><FileDrop files={a} onChange={(f) => { setA(f); job.reset(); }} kinds={["pdf"]} accept=".pdf" label="the original" compact /></div>
        <div className="space-y-1"><p className="text-sm font-medium">Changed PDF</p><FileDrop files={b} onChange={(f) => { setB(f); job.reset(); }} kinds={["pdf"]} accept=".pdf" label="the changed version" compact /></div>
      </div>
      <Button variant="primary" onClick={run} disabled={!a[0] || !b[0] || job.running}>Compare text</Button>
      <JobStatus state={job.state} />
      {res && (
        <>
          <div className="grid gap-2 sm:grid-cols-4"><Stat label="Words added" value={added.toLocaleString()} /><Stat label="Words removed" value={removed.toLocaleString()} /><Stat label="Pages (original)" value={res.pa} /><Stat label="Pages (changed)" value={res.pb} /></div>
          <Segmented label="Granularity" value={gran} onChange={setGran} options={[{ value: "words", label: "Words" }, { value: "lines", label: "Lines" }]} />
          {added + removed === 0 ? <p className="rounded-lg border border-success/30 bg-success-soft p-3 text-sm">The text of both PDFs is identical.</p> : (
            <div className="max-h-[36rem] overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-surface p-4 font-serif text-[15px] leading-relaxed">
              {parts.map((p, i) => <span key={i} className={p.added ? "bg-success-soft text-success underline decoration-success/40" : p.removed ? "bg-danger-soft text-danger line-through" : ""}>{p.value}</span>)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
