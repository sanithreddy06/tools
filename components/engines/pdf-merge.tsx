"use client";
import * as React from "react";
import { Combine, ArrowDownAZ } from "lucide-react";
import { mergePdfs } from "@/lib/processors/pdf/ops";
import { PasswordRequiredError } from "@/lib/processors/pdf/core";
import { FileDrop } from "@/components/upload/file-drop";
import { SortableFiles } from "@/components/upload/sortable-files";
import { Button } from "@/components/ui/button";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import type { EngineProps } from "./types";

export default function PdfMergeEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const job = useJob<Blob>();
  const run = () => job.run(async ({ progress, signal }) => {
    try {
      return await mergePdfs(files.map((file) => ({ file })), (i) => progress(i / files.length, `Adding ${files[i].name}`), signal);
    } catch (e) {
      if (e instanceof PasswordRequiredError) throw new Error("One of the files is password-protected. Unlock it with “Remove PDF password” first, then merge.");
      throw e;
    }
  });
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["pdf"]} accept="application/pdf,.pdf" label="PDF files" multiple hideList />
      {files.length > 0 && (
        <>
          <div className="flex items-center justify-between"><p className="text-sm text-fg-muted">{files.length} files · drag to reorder</p><Button size="sm" variant="ghost" onClick={() => setFiles([...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })))}><ArrowDownAZ /> Sort by name</Button></div>
          <SortableFiles files={files} onChange={(f) => { setFiles(f); job.reset(); }} />
          <Button variant="primary" size="lg" onClick={run} disabled={files.length < 2 || job.running}><Combine /> Merge {files.length} PDFs</Button>
          {files.length < 2 && <p className="text-sm text-fg-muted">Add at least two PDFs.</p>}
          <JobStatus state={job.state} onCancel={job.cancel} />
          {job.state.status === "done" && <ResultCard name="merged.pdf" blob={job.state.result} originalSize={files.reduce((s, f) => s + f.size, 0)} />}
        </>
      )}
    </div>
  );
}
