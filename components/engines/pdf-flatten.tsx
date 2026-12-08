"use client";
import * as React from "react";
import { Layers } from "lucide-react";
import { loadPdf } from "@/lib/processors/pdf/core";
import { flattenPdf } from "@/lib/processors/pdf/ops";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function PdfFlattenEngine(_: EngineProps) {
  const job = useJob<{ blob: Blob; fields: number }>();
  const { file, pdf, input, ready } = usePdfInput(job.reset);
  const run = () => job.run(async () => flattenPdf(await loadPdf(file!, { password: pdf.password })));
  const res = job.state.status === "done" ? job.state.result : null;
  return (
    <div className="space-y-4">
      {input}
      {ready && <Button variant="primary" onClick={run} disabled={job.running}><Layers /> Flatten form fields</Button>}
      <JobStatus state={job.state} />
      {res && file && (res.fields === 0 ? <Alert tone="info">This PDF has no form fields, so there was nothing to flatten.</Alert> : <><p className="text-sm">Flattened {res.fields} field{res.fields === 1 ? "" : "s"}.</p><ResultCard name={`${baseName(file.name)}-flattened.pdf`} blob={res.blob} originalSize={file.size} /></>)}
      <p className="text-xs text-fg-muted">Flattening draws each field&apos;s current value into the page and removes the interactive field. Comments and other annotations are not flattened.</p>
    </div>
  );
}
