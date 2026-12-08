"use client";
import * as React from "react";
import { Unlock } from "lucide-react";
import { loadPdf } from "@/lib/processors/pdf/core";
import { unlockPdf } from "@/lib/processors/pdf/ops";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function PdfUnlockEngine(_: EngineProps) {
  const job = useJob<Blob>();
  const { file, pdf, input, ready } = usePdfInput(job.reset);
  const run = () => job.run(async () => unlockPdf(await loadPdf(file!, { password: pdf.password })));
  return (
    <div className="space-y-4">
      {input}
      {ready && !pdf.password && <Alert tone="info" title="This PDF doesn't need a password to open">It may still have permission restrictions (owner password). Saving a copy below removes those restrictions too.</Alert>}
      {ready && <Button variant="primary" onClick={run} disabled={job.running}><Unlock /> Save without password</Button>}
      <JobStatus state={job.state} />
      {job.state.status === "done" && file && <ResultCard name={`${baseName(file.name)}-unlocked.pdf`} blob={job.state.result} originalSize={file.size} />}
      <p className="text-xs text-fg-muted">You need to know the password. This tool does not guess, crack or bypass passwords.</p>
    </div>
  );
}
