"use client";
import * as React from "react";
import { Save } from "lucide-react";
import { loadPdf, savePdf } from "@/lib/processors/pdf/core";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { Button } from "@/components/ui/button";
import { Input, Label, Checkbox } from "@/components/ui/field";
import { KeyValue } from "@/components/ui/panel";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

type F = { title: string; author: string; subject: string; keywords: string; creator: string; producer: string };
const FIELDS: [keyof F, string][] = [["title", "Title"], ["author", "Author"], ["subject", "Subject"], ["keywords", "Keywords (comma-separated)"], ["creator", "Creator (application)"], ["producer", "Producer"]];

export default function PdfMetadataEngine({ tool }: EngineProps) {
  const readOnly = cfg(tool, "readOnly", false);
  const job = useJob<Blob>();
  const { file, pdf, input } = usePdfInput(job.reset);
  const [f, setF] = React.useState<F | null>(null);
  const [info, setInfo] = React.useState<[string, string][]>([]);
  const [clearDates, setClearDates] = React.useState(false);
  React.useEffect(() => {
    setF(null);
    if (!pdf.doc || !file) return;
    loadPdf(file, { password: pdf.password }).then((d) => {
      setF({ title: d.getTitle() ?? "", author: d.getAuthor() ?? "", subject: d.getSubject() ?? "", keywords: d.getKeywords() ?? "", creator: d.getCreator() ?? "", producer: d.getProducer() ?? "" });
      setInfo([["Pages", String(d.getPageCount())], ["Created", d.getCreationDate()?.toLocaleString() ?? "—"], ["Modified", d.getModificationDate()?.toLocaleString() ?? "—"], ["PDF version", ""], ["Encryption", d.isEncrypted ? (pdf.password ? "Yes, needs a password to open" : "Yes, permissions only (opens without a password)") : "None"]]);
    }).catch(() => {});
    pdf.doc.getMetadata().then((m) => {
      const i = m.info as { PDFFormatVersion?: string; IsLinearized?: boolean; IsAcroFormPresent?: boolean; IsXFAPresent?: boolean; Language?: string };
      const yes = (b?: boolean) => (b ? "Yes" : "No");
      setInfo((x) => [
        ...x.map(([k, v]): [string, string] => (k === "PDF version" ? [k, i.PDFFormatVersion ?? "—"] : [k, v])),
        ["Fast web view (linearised)", yes(i.IsLinearized)], ["Form fields (AcroForm)", yes(i.IsAcroFormPresent)], ["XFA form", yes(i.IsXFAPresent)],
        ["Language", i.Language ?? "—"], ["XMP metadata stream", m.metadata ? "Present" : "None"],
      ]);
    }).catch(() => {});
  }, [pdf.doc, file, pdf.password]);
  const run = () => job.run(async () => {
    const d = await loadPdf(file!, { password: pdf.password });
    d.setTitle(f!.title); d.setAuthor(f!.author); d.setSubject(f!.subject);
    d.setKeywords(f!.keywords.split(",").map((s) => s.trim()).filter(Boolean)); d.setCreator(f!.creator); d.setProducer(f!.producer);
    if (clearDates) { d.setCreationDate(new Date(0)); d.setModificationDate(new Date(0)); } else d.setModificationDate(new Date());
    return savePdf(d);
  });
  return (
    <div className="space-y-4">
      {input}
      {f && readOnly && (
        <div className="grid gap-4 lg:grid-cols-2">
          <KeyValue rows={FIELDS.map(([k, l]): [string, string] => [l.replace(/ \(.*\)$/, ""), f[k] || "—"])} />
          <KeyValue rows={info} />
        </div>
      )}
      {f && !readOnly && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
            {FIELDS.map(([k, l]) => <div key={k} className="space-y-1.5"><Label htmlFor={`md-${k}`}>{l}</Label><Input id={`md-${k}`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>)}
            <Checkbox label="Reset creation and modification dates" checked={clearDates} onChange={setClearDates} />
            <div className="flex gap-2"><Button variant="primary" onClick={run} disabled={job.running}><Save /> Save PDF</Button><Button variant="ghost" onClick={() => setF({ title: "", author: "", subject: "", keywords: "", creator: "", producer: "" })}>Clear all fields</Button></div>
            <JobStatus state={job.state} />
          </div>
          <KeyValue rows={info} />
        </div>
      )}
      {job.state.status === "done" && file && <ResultCard name={`${baseName(file.name)}.pdf`} blob={job.state.result} originalSize={file.size} />}
      {!readOnly && <p className="text-xs text-fg-muted">Some PDFs also store an XMP metadata stream that certain apps prefer; this tool edits the standard document information fields.</p>}
    </div>
  );
}
