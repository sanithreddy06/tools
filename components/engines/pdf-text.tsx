"use client";
import * as React from "react";
import { extractText } from "@/lib/processors/pdf/text";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { Checkbox } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { CopyButton, DownloadButton, JobStatus } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function PdfTextEngine(_: EngineProps) {
  const job = useJob<string[]>();
  const { file, pdf, input } = usePdfInput(job.reset);
  const [markers, setMarkers] = React.useState(true);
  React.useEffect(() => { if (pdf.doc) void job.run(({ progress, signal }) => extractText(pdf.doc!, (i) => progress(i / pdf.doc!.numPages, `Reading page ${i}`), signal)); }, [pdf.doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = job.state.status === "done" ? job.state.result : null;
  const text = pages ? pages.map((p, i) => (markers ? `--- Page ${i + 1} ---\n${p}` : p)).join("\n\n") : "";
  const empty = pages && pages.every((p) => !p.trim());
  return (
    <div className="space-y-4">
      {input}
      <JobStatus state={job.state} onCancel={job.cancel} />
      {empty && <Alert tone="warning" title="No text layer found">This looks like a scanned PDF (pictures of text). Extracting it needs OCR, which isn&apos;t available here yet.</Alert>}
      {pages && !empty && file && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3"><Checkbox label="Page markers" checked={markers} onChange={setMarkers} /><span className="text-sm text-fg-muted">{text.split(/\s+/).filter(Boolean).length.toLocaleString()} words</span>
            <div className="ml-auto flex gap-2"><CopyButton text={text} /><DownloadButton size="sm" text={text} filename={`${baseName(file.name)}.txt`} /></div></div>
          <textarea readOnly value={text} rows={22} className="w-full rounded-lg border border-border bg-surface p-3 font-mono text-[13px] leading-relaxed" aria-label="Extracted text" />
          <p className="text-xs text-fg-muted">Reading order follows how the PDF stores text; complex layouts (columns, tables) may come out in an unexpected order.</p>
        </div>
      )}
    </div>
  );
}
