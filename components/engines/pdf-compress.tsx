"use client";
import * as React from "react";
import { Minimize2 } from "lucide-react";
import { loadPdf, pdfLib, renderPage, savePdf } from "@/lib/processors/pdf/core";
import { canvasToBlob } from "@/lib/processors/image/canvas";
import { FileDrop } from "@/components/upload/file-drop";
import { PdfLoadState, usePdfjs } from "@/components/pdf/pdf-bits";
import { Button } from "@/components/ui/button";
import { Segmented, Slider } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function PdfCompressEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const pdf = usePdfjs(files[0]);
  const [mode, setMode] = React.useState<"lossless" | "images">("lossless");
  const [dpi, setDpi] = React.useState(110);
  const [q, setQ] = React.useState(65);
  const [gray, setGray] = React.useState(false);
  const job = useJob<{ blob: Blob; kept: boolean }>();
  const run = () => job.run(async ({ progress, signal }) => {
    let blob: Blob;
    if (mode === "lossless") {
      progress(null, "Rewriting document structure");
      const doc = await loadPdf(files[0], { password: pdf.password });
      blob = await savePdf(doc, { objectStreams: true });
    } else {
      const { PDFDocument } = await pdfLib();
      const out = await PDFDocument.create();
      const n = pdf.doc!.numPages;
      for (let i = 1; i <= n; i++) {
        if (signal.aborted) throw new DOMException("Aborted", "AbortError");
        progress((i - 1) / n, `Rendering page ${i} of ${n}`);
        const page = await pdf.doc!.getPage(i);
        const vp = page.getViewport({ scale: 1 });
        const c = await renderPage(page, dpi / 72);
        if (gray) { const x = c.getContext("2d")!; const d = x.getImageData(0, 0, c.width, c.height); for (let k = 0; k < d.data.length; k += 4) { const y = 0.299 * d.data[k] + 0.587 * d.data[k + 1] + 0.114 * d.data[k + 2]; d.data[k] = d.data[k + 1] = d.data[k + 2] = y; } x.putImageData(d, 0, 0); }
        const jpg = await canvasToBlob(c, "image/jpeg", q / 100);
        page.cleanup();
        const img = await out.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
        const p = out.addPage([vp.width, vp.height]);
        p.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
      }
      blob = await savePdf(out);
    }
    if (blob.size >= files[0].size) return { blob: files[0], kept: true };
    return { blob, kept: false };
  });
  const res = job.state.status === "done" ? job.state.result : null;
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["pdf"]} accept="application/pdf,.pdf" label="a PDF" />
      <PdfLoadState state={pdf} />
      {pdf.doc && (
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          <Segmented label="Method" value={mode} onChange={(v) => { setMode(v); job.reset(); }} options={[{ value: "lossless", label: "Lossless (keeps text)" }, { value: "images", label: "Strong (pages to images)" }]} />
          {mode === "lossless" ? <p className="text-sm text-fg-muted">Rewrites the PDF with compressed object streams and drops unused objects. Text, links and quality are unchanged. Savings vary from nothing to a lot, depending on how the file was made.</p> : (
            <>
              <Alert tone="warning" title="Text will no longer be selectable">Every page is re-rendered as a JPEG image. This is effective for scans and photo-heavy PDFs, but removes text, links and form fields.</Alert>
              <div className="grid gap-4 sm:grid-cols-3">
                <Slider label="Resolution" value={dpi} min={50} max={220} onChange={setDpi} format={(v) => `${v} DPI`} />
                <Slider label="JPEG quality" value={q} min={20} max={95} onChange={setQ} format={(v) => `${v}%`} />
                <Segmented label="Colour" value={gray ? "gray" : "colour"} onChange={(v) => setGray(v === "gray")} options={[{ value: "colour", label: "Colour" }, { value: "gray", label: "Greyscale" }]} className="self-end" />
              </div>
            </>
          )}
          <Button variant="primary" onClick={run} disabled={job.running}><Minimize2 /> Compress</Button>
          <JobStatus state={job.state} onCancel={job.cancel} />
        </div>
      )}
      {res && (res.kept ? <Alert tone="info" title="No reduction possible">This PDF is already as small as this method can make it, so your original file is unchanged.{mode === "lossless" && " Try the Strong method for scanned documents."}</Alert> : <ResultCard name={`${baseName(files[0].name)}-compressed.pdf`} blob={res.blob} originalSize={files[0].size} />)}
    </div>
  );
}
