"use client";
import * as React from "react";
import { Wrench } from "lucide-react";
import { repairPdf } from "@/lib/processors/pdf/ops";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function PdfRepairEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const job = useJob<{ blob: Blob; pages: number; skipped: number }>();
  const res = job.state.status === "done" ? job.state.result : null;
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["pdf", "any"]} accept=".pdf" label="a damaged PDF" />
      {files[0] && <Button variant="primary" onClick={() => job.run(() => repairPdf(files[0]))} disabled={job.running}><Wrench /> Try to repair</Button>}
      <JobStatus state={job.state} />
      {res && (
        <>
          <Alert tone={res.skipped ? "warning" : "success"} title={`Recovered ${res.pages} page${res.pages === 1 ? "" : "s"}`}>{res.skipped ? `${res.skipped} page(s) were too damaged to copy and were left out.` : "Every page could be read. Check the result before relying on it."}</Alert>
          <ResultCard name={`${baseName(files[0].name)}-repaired.pdf`} blob={res.blob} originalSize={files[0].size} />
        </>
      )}
    </div>
  );
}
