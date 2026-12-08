"use client";
import * as React from "react";
import { FileDrop } from "@/components/upload/file-drop";
import { Checkbox, Segmented, Textarea } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { CopyButton, DownloadButton } from "@/components/tools/common";
import { docxToHtml, docxToText, pptxToText } from "@/lib/processors/document/office";
import { sanitizeHtml } from "@/lib/processors/code/sanitize";
import { errorMessage } from "@/hooks/use-job";
import { baseName, sanitizeFilename } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

export default function OfficeExtractEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "docx-text") as "docx-text" | "docx-html" | "pptx-text";
  const pptx = mode === "pptx-text";
  const [files, setFiles] = React.useState<File[]>([]);
  const [out, setOut] = React.useState<{ text: string; html?: string; warnings: string[] } | null>(null);
  const [err, setErr] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [notes, setNotes] = React.useState(true);
  const [images, setImages] = React.useState(true);
  const [view, setView] = React.useState<"preview" | "code">("preview");
  React.useEffect(() => {
    let live = true;
    setOut(null); setErr("");
    const f = files[0];
    if (!f) return;
    setBusy(true);
    (async () => {
      if (mode === "docx-text") return docxToText(f);
      if (mode === "docx-html") { const r = await docxToHtml(f, { images }); const clean = sanitizeHtml(r.html); return { text: clean, html: clean, warnings: r.warnings }; }
      const r = await pptxToText(f, { notes });
      return { text: r.slides.map((s) => `--- Slide ${s.n} ---\n${s.text.join("\n")}${s.notes.length ? `\n\nNotes:\n${s.notes.join("\n")}` : ""}`).join("\n\n"), warnings: [] };
    })().then((r) => live && setOut(r), (e) => live && setErr(errorMessage(e))).finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [files, mode, notes, images]);
  const name = files[0] ? sanitizeFilename(baseName(files[0].name)) : "document";
  const isHtml = mode === "docx-html";
  const fullHtml = out?.html ? `<!doctype html>\n<html><head><meta charset="utf-8"><title>${name}</title></head>\n<body>\n${out.html}\n</body></html>\n` : "";
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={[pptx ? "pptx" : "docx"]} accept={pptx ? ".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" : ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"} label={pptx ? "a PowerPoint .pptx file" : "a Word .docx file"} />
      <div className="flex flex-wrap gap-4">
        {pptx && <Checkbox label="Include speaker notes" checked={notes} onChange={setNotes} />}
        {isHtml && <Checkbox label="Embed images (as data URIs)" checked={images} onChange={setImages} />}
      </div>
      {busy && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Reading document…</p>}
      {err && <Alert tone="danger">{err}</Alert>}
      {out && (
        <div className="space-y-3">
          {out.warnings.length > 0 && <Alert tone="info">Some formatting wasn&apos;t converted: {out.warnings.slice(0, 3).join("; ")}{out.warnings.length > 3 ? ` (+${out.warnings.length - 3} more)` : ""}</Alert>}
          {isHtml && <Segmented label="Show" value={view} onChange={setView} options={[{ value: "preview", label: "Preview" }, { value: "code", label: "HTML" }]} />}
          {isHtml && view === "preview"
            ? <div className="prose-tool max-h-[36rem] overflow-auto rounded-lg border border-border bg-surface p-5" dangerouslySetInnerHTML={{ __html: out.html! }} />
            : <Textarea readOnly rows={18} value={out.text} className="font-mono text-xs" aria-label="Extracted output" />}
          <div className="flex flex-wrap gap-2">
            <CopyButton text={out.text} />
            {isHtml ? <DownloadButton text={fullHtml} mime="text/html" filename={`${name}.html`} label="Download HTML" /> : <DownloadButton text={out.text} filename={`${name}.txt`} label="Download text" />}
          </div>
          <p className="text-xs text-fg-muted">{isHtml ? "Converted HTML is cleaned of scripts and unsafe attributes. Layout details like columns, headers and footers aren't kept." : pptx ? "Text is taken from slide shapes in slide order. Text inside charts and images isn't included." : "Headers, footers and text boxes may not be included."}</p>
        </div>
      )}
    </div>
  );
}
