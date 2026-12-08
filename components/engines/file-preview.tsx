"use client";
import * as React from "react";
import Link from "next/link";
import { FileDrop } from "@/components/upload/file-drop";
import { Alert, Spinner } from "@/components/ui/feedback";
import { KeyValue } from "@/components/ui/panel";
import { DataGrid } from "@/components/data/data-grid";
import { PageThumb, usePdfjs, PdfLoadState } from "@/components/pdf/pdf-bits";
import { detectFileType, type Detected } from "@/lib/files/signature";
import { sniffText } from "@/lib/files/text-sniff";
import { parseCsv, type Table } from "@/lib/processors/data/csv";
import { sanitizeHtml } from "@/lib/processors/code/sanitize";
import { formatBytes } from "@/lib/files/format";
import { useObjectUrl } from "@/hooks/use-object-url";
import { errorMessage } from "@/hooks/use-job";
import type { EngineProps } from "./types";

const TEXT_LIMIT = 2 * 1024 * 1024;
type View =
  | { kind: "image" | "audio" | "svg" } | { kind: "pdf" }
  | { kind: "text"; text: string; truncated: boolean } | { kind: "table"; table: Table }
  | { kind: "html"; html: string } | { kind: "archive"; entries: { path: string; size: number }[]; format: string }
  | { kind: "none"; reason: string };

async function buildView(f: File, det: Detected | null): Promise<View> {
  const fam = det?.family, id = det?.id ?? "";
  if (id === "svg") return { kind: "svg" };
  if (fam === "image" && !["heic", "heif", "psd", "tiff", "raw"].includes(id)) return { kind: "image" };
  if (fam === "audio") return { kind: "audio" };
  if (id === "pdf") return { kind: "pdf" };
  if (id === "docx") { const { docxToHtml } = await import("@/lib/processors/document/office"); return { kind: "html", html: sanitizeHtml((await docxToHtml(f)).html) }; }
  if (fam === "archive" || ["xlsx", "pptx", "epub", "jar", "apk"].includes(id)) {
    const { openArchive } = await import("@/lib/processors/archive/read");
    const a = await openArchive(f);
    await a.close();
    return { kind: "archive", format: a.format, entries: a.entries.filter((e) => !e.dir).map((e) => ({ path: e.safePath, size: e.size })) };
  }
  if (fam === "text" || fam === "data") {
    const truncated = f.size > TEXT_LIMIT;
    const text = await f.slice(0, TEXT_LIMIT).text();
    if (id === "csv" || id === "tsv") return { kind: "table", table: parseCsv(text) };
    if (id === "json") { try { return { kind: "text", text: JSON.stringify(JSON.parse(text), null, 2), truncated }; } catch { /* show raw */ } }
    return { kind: "text", text, truncated };
  }
  return { kind: "none", reason: det ? `${det.label} files can't be previewed in the browser.` : "This file type isn't recognised, so it can't be previewed. Try the hex viewer to look at its bytes." };
}

export default function FilePreviewEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const f = files[0];
  const [det, setDet] = React.useState<Detected | null>(null);
  const [view, setView] = React.useState<View | null>(null);
  const [err, setErr] = React.useState("");
  const url = useObjectUrl(view && ["image", "audio", "svg"].includes(view.kind) ? f : null);
  React.useEffect(() => {
    let live = true;
    setView(null); setErr(""); setDet(null);
    if (!f) return;
    (async () => {
      const head = new Uint8Array(await f.slice(0, 4096).arrayBuffer());
      const d = (await detectFileType(f)) ?? sniffText(head, f.name);
      if (!live) return;
      setDet(d);
      setView(await buildView(f, d));
    })().catch((e) => live && setErr(errorMessage(e)));
    return () => { live = false; };
  }, [f]);
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["any"]} label="any file" warnAbove={Infinity} />
      {f && <KeyValue rows={[["File", f.name], ["Type", det ? `${det.label} (${det.mime})` : "Unknown"], ["Size", formatBytes(f.size)], ["Modified", new Date(f.lastModified).toLocaleString()]]} />}
      {f && !view && !err && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Preparing preview…</p>}
      {err && <Alert tone="danger">{err}</Alert>}
      {view && <Preview view={view} file={f} url={url} />}
      <p className="text-xs text-fg-muted">Previews run inside this page. Nothing is uploaded, and active content (scripts, macros, embedded HTML) is never executed. SVGs are shown as images, which stops any scripts inside them.</p>
    </div>
  );
}

function Preview({ view, file, url }: { view: View; file: File; url: string | null }) {
  switch (view.kind) {
    case "image": case "svg": return url ? <div className="checker grid place-items-center rounded-lg border border-border p-3"><img src={url} alt={file.name} className="max-h-[70vh] max-w-full object-contain" /></div> : null;
    case "audio": return url ? <audio controls src={url} className="w-full" /> : null;
    case "pdf": return <PdfPreview file={file} />;
    case "text": return <><pre className="max-h-[36rem] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-surface p-4 font-mono text-xs">{view.text}</pre>{view.truncated && <p className="text-sm text-fg-muted">Showing the first 2 MB.</p>}</>;
    case "table": return <DataGrid table={view.table} />;
    case "html": return <div className="prose-tool max-h-[36rem] overflow-auto rounded-lg border border-border bg-surface p-5" dangerouslySetInnerHTML={{ __html: view.html }} />;
    case "archive": return <div className="space-y-2"><p className="text-sm text-fg-muted">{view.format} with {view.entries.length.toLocaleString()} files</p><DataGrid table={{ headers: ["Path", "Size"], rows: view.entries.slice(0, 20000).map((e) => [e.path, formatBytes(e.size)]) }} height={360} /></div>;
    case "none": return <Alert tone="info">{view.reason}</Alert>;
  }
}

function PdfPreview({ file }: { file: File }) {
  const pdf = usePdfjs(file);
  const n = pdf.doc?.numPages ?? 0;
  return (
    <div className="space-y-3">
      <PdfLoadState state={pdf} />
      {pdf.doc && <div className="flex flex-wrap gap-3">{Array.from({ length: Math.min(n, 12) }, (_, i) => <PageThumb key={i} doc={pdf.doc!} index={i} width={200} />)}</div>}
      {n > 12 && <p className="text-sm text-fg-muted">Showing 12 of {n} pages. Open the full document in the <Link className="text-accent underline" href="/tools/pdf-viewer">PDF viewer</Link>.</p>}
    </div>
  );
}
