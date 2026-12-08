"use client";
import * as React from "react";
import { useDerivedState } from "@/hooks/use-derived-state";
import { useAsync } from "@/hooks/use-async";
import { Save } from "lucide-react";
import { loadPdf, pdfLib, savePdf } from "@/lib/processors/pdf/core";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

type Field =
  | { kind: "text"; name: string; value: string; multiline: boolean; max?: number; readOnly: boolean }
  | { kind: "check"; name: string; value: boolean; readOnly: boolean }
  | { kind: "radio" | "dropdown" | "list"; name: string; value: string; options: string[]; readOnly: boolean }
  | { kind: "other"; name: string; type: string };

export default function PdfFormsEngine(_: EngineProps) {
  const job = useJob<Blob>();
  const { file, pdf, input } = usePdfInput(job.reset);
  const [flatten, setFlatten] = React.useState(false);
  const loaded = useAsync(pdf.doc && file ? async () => {
      const lib = await pdfLib();
      const d = await loadPdf(file, { password: pdf.password });
      const form = d.getForm();
      return { xfa: form.hasXFA(), fields: form.getFields().map((f): Field => {
        const name = f.getName(), ro = f.isReadOnly();
        if (f instanceof lib.PDFTextField) return { kind: "text", name, value: f.getText() ?? "", multiline: f.isMultiline(), max: f.getMaxLength(), readOnly: ro };
        if (f instanceof lib.PDFCheckBox) return { kind: "check", name, value: f.isChecked(), readOnly: ro };
        if (f instanceof lib.PDFRadioGroup) return { kind: "radio", name, value: f.getSelected() ?? "", options: f.getOptions(), readOnly: ro };
        if (f instanceof lib.PDFDropdown) return { kind: "dropdown", name, value: f.getSelected()[0] ?? "", options: f.getOptions(), readOnly: ro };
        if (f instanceof lib.PDFOptionList) return { kind: "list", name, value: f.getSelected()[0] ?? "", options: f.getOptions(), readOnly: ro };
        return { kind: "other", name, type: f.constructor.name.replace("PDF", "") };
      }) };
  } : null, [pdf.doc, file, pdf.password]);
  const xfa = loaded.value?.xfa ?? false;
  const err = loaded.error ? (loaded.error as Error).message : "";
  const [fields, setFields] = useDerivedState(loaded.value, (v) => v?.fields ?? null);
  const upd = (i: number, v: string | boolean) => setFields((fs) => fs!.map((f, j) => (j === i ? ({ ...f, value: v } as Field) : f)));
  const run = () => job.run(async () => {
    const lib = await pdfLib();
    const d = await loadPdf(file!, { password: pdf.password });
    const form = d.getForm();
    for (const f of fields!) {
      if (f.kind === "other" || f.readOnly) continue;
      const pf = form.getField(f.name);
      if (f.kind === "text" && pf instanceof lib.PDFTextField) pf.setText(f.value || undefined);
      else if (f.kind === "check" && pf instanceof lib.PDFCheckBox) { if (f.value) pf.check(); else pf.uncheck(); }
      else if (f.kind === "radio" && pf instanceof lib.PDFRadioGroup) { if (f.value) pf.select(f.value); else pf.clear(); }
      else if (f.kind === "dropdown" && pf instanceof lib.PDFDropdown) { if (f.value) pf.select(f.value); else pf.clear(); }
      else if (f.kind === "list" && pf instanceof lib.PDFOptionList) { if (f.value) pf.select(f.value); else pf.clear(); }
    }
    if (flatten) form.flatten(); else form.updateFieldAppearances();
    return savePdf(d);
  });
  const editable = fields?.filter((f) => f.kind !== "other") ?? [];
  return (
    <div className="space-y-4">
      {input}
      {err && <Alert tone="danger">{err}</Alert>}
      {xfa && <Alert tone="warning" title="This is an XFA form">XFA (dynamic) forms can only be filled in Adobe Reader. If the PDF also contains standard fields they are listed below, but the form may not display your entries correctly elsewhere.</Alert>}
      {fields && editable.length === 0 && <Alert tone="info">This PDF has no fillable form fields. To type onto it anyway, use Add text to PDF.</Alert>}
      {editable.length > 0 && file && (
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          <p className="text-sm text-fg-muted">{editable.length} fillable field{editable.length === 1 ? "" : "s"}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {fields!.map((f, i) => {
              if (f.kind === "other") return null;
              const id = `ff-${i}`;
              return (
                <div key={f.name + i} className="space-y-1.5">
                  {f.kind === "check" ? <Checkbox label={f.name} checked={f.value} onChange={(v) => upd(i, v)} disabled={f.readOnly} /> : <Label htmlFor={id}>{f.name}{f.readOnly && " (read-only)"}</Label>}
                  {f.kind === "text" && (f.multiline ? <textarea id={id} value={f.value} maxLength={f.max} disabled={f.readOnly} onChange={(e) => upd(i, e.target.value)} rows={3} className="w-full rounded-md border border-border-strong bg-surface p-2 text-sm" /> : <Input id={id} value={f.value} maxLength={f.max} disabled={f.readOnly} onChange={(e) => upd(i, e.target.value)} />)}
                  {(f.kind === "radio" || f.kind === "dropdown" || f.kind === "list") && <Select id={id} value={f.value} disabled={f.readOnly} onChange={(e) => upd(i, e.target.value)}><option value="">—</option>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}</Select>}
                </div>
              );
            })}
          </div>
          <Checkbox label="Flatten after filling (makes fields non-editable)" checked={flatten} onChange={setFlatten} />
          <Button variant="primary" onClick={run} disabled={job.running}><Save /> Save filled PDF</Button>
          <JobStatus state={job.state} />
          <p className="text-xs text-fg-muted">Text uses the form&apos;s own font where possible. Characters outside that font (e.g. Indian scripts in a Latin-only form) may not display.</p>
        </div>
      )}
      {job.state.status === "done" && file && <ResultCard name={`${baseName(file.name)}-filled.pdf`} blob={job.state.result} originalSize={file.size} />}
    </div>
  );
}
