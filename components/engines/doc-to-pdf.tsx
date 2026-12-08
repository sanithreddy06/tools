"use client";
import * as React from "react";
import { FileOutput, Printer } from "lucide-react";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Segmented, Select, Textarea } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob, errorMessage } from "@/hooks/use-job";
import { markdownToSafeHtml, sanitizeHtml } from "@/lib/processors/code/sanitize";
import { textToPdf, unsupportedChars } from "@/lib/processors/pdf/layout";
import { printHtml, escapeHtml } from "@/lib/files/print";
import { baseName, sanitizeFilename } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

type From = "markdown" | "html" | "text" | "docx";
const ACCEPT: Record<From, string> = { markdown: ".md,.markdown,.txt,text/markdown", html: ".html,.htm,text/html", text: ".txt,.log,.csv,.md,text/plain", docx: ".docx" };

export default function DocToPdfEngine({ tool }: EngineProps) {
  const from = cfg(tool, "mode", cfg(tool, "from", "text")) as From;
  const [src, setSrc] = React.useState<"file" | "type">(from === "docx" ? "file" : "type");
  const [files, setFiles] = React.useState<File[]>([]);
  const [text, setText] = React.useState("");
  const [html, setHtml] = React.useState("");
  const [loadErr, setLoadErr] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [size, setSize] = React.useState("A4");
  const [landscape, setLandscape] = React.useState(false);
  const [font, setFont] = React.useState("11");
  const [mono, setMono] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [numbers, setNumbers] = React.useState(true);
  const job = useJob<{ name: string; blob: Blob }>();

  React.useEffect(() => {
    const f = files[0];
    if (!f || src !== "file") return;
    setLoadErr("");
    if (from === "docx") {
      setLoading(true);
      import("@/lib/processors/document/office").then((m) => m.docxToHtml(f)).then((r) => setHtml(sanitizeHtml(r.html)), (e) => setLoadErr(errorMessage(e))).finally(() => setLoading(false));
    } else f.text().then(setText);
  }, [files, src, from]);
  React.useEffect(() => {
    if (from === "docx" || from === "text") return;
    let live = true;
    const t = setTimeout(async () => { const h = from === "markdown" ? await markdownToSafeHtml(text) : sanitizeHtml(text); if (live) setHtml(h); }, 150);
    return () => { live = false; clearTimeout(t); };
  }, [text, from]);
  React.useEffect(() => { job.reset(); }, [text, html, size, landscape, font, mono, title, numbers]); // eslint-disable-line react-hooks/exhaustive-deps

  const plain = from === "text";
  const content = plain ? text : html;
  const sample = plain ? text : (typeof document !== "undefined" && html ? new DOMParser().parseFromString(html, "text/html").body.textContent ?? "" : "");
  const bad = React.useMemo(() => unsupportedChars(sample + title), [sample, title]);
  const name = files[0] && src === "file" ? sanitizeFilename(baseName(files[0].name)) : "document";
  const run = () => job.run(async () => {
    const opts = { pageSize: size, landscape, fontSize: Number(font), title: title || undefined, pageNumbers: numbers };
    if (plain) return { name: `${name}.pdf`, blob: await textToPdf(text, { ...opts, mono }) };
    const { htmlToBlocks } = await import("@/lib/processors/pdf/html-blocks");
    const { richToPdf } = await import("@/lib/processors/pdf/rich");
    const blocks = htmlToBlocks(html);
    if (title) blocks.unshift({ type: "heading", level: 1, runs: [{ text: title, style: "b" }] });
    if (!blocks.length) throw new Error("There's no text to put in the PDF.");
    return { name: `${name}.pdf`, blob: await richToPdf(blocks, opts) };
  });
  const print = () => printHtml((title ? `<h1>${escapeHtml(title)}</h1>` : "") + (plain ? `<pre style="white-space:pre-wrap;${mono ? "" : "font-family:inherit;background:none;padding:0"}">${escapeHtml(text)}</pre>` : html), { title: title || name, landscape, pageSize: size, css: `html{font-size:${font}pt}` });

  return (
    <div className="space-y-4">
      {from !== "docx" && <Segmented label="Input" value={src} onChange={setSrc} options={[{ value: "type", label: "Type or paste" }, { value: "file", label: "Open file" }]} />}
      {src === "file"
        ? <FileDrop files={files} onChange={setFiles} kinds={from === "docx" ? ["docx"] : ["text", "any"]} accept={ACCEPT[from]} label={from === "docx" ? "a Word .docx file" : `a ${from === "markdown" ? "Markdown" : from === "html" ? "HTML" : "text"} file`} />
        : <Textarea rows={12} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-xs" placeholder={from === "markdown" ? "# Heading\n\nSome **bold** text and a list:\n\n- one\n- two" : from === "html" ? "<h1>Hello</h1><p>Paragraph</p>" : "Type or paste text…"} aria-label="Document source" />}
      {loading && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Reading document…</p>}
      {loadErr && <Alert tone="danger">{loadErr}</Alert>}
      {!plain && html && <div className="prose-tool max-h-80 overflow-auto rounded-lg border border-border bg-surface p-5" dangerouslySetInnerHTML={{ __html: html }} />}
      {content.trim() && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Title (optional)"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <Field label="Page size"><Select value={size} onChange={(e) => setSize(e.target.value)}>{["A4", "A5", "A3", "Letter", "Legal"].map((s) => <option key={s}>{s}</option>)}</Select></Field>
            <Field label="Font size (pt)"><Select value={font} onChange={(e) => setFont(e.target.value)}>{["9", "10", "11", "12", "14", "16"].map((s) => <option key={s}>{s}</option>)}</Select></Field>
            <div className="flex flex-col justify-end gap-2 pb-1"><Checkbox label="Landscape" checked={landscape} onChange={setLandscape} /><Checkbox label="Page numbers" checked={numbers} onChange={setNumbers} /></div>
          </div>
          {plain && <Checkbox label="Monospaced font (keeps code and tables aligned)" checked={mono} onChange={setMono} />}
          {bad.length > 0 && <Alert tone="warning">Some characters ({bad.slice(0, 8).join(" ")}) aren&apos;t covered by the built-in PDF fonts and would show as “?”. Use <b>Print / Save as PDF</b>, which uses your device&apos;s fonts and supports every language.</Alert>}
          <div className="flex flex-wrap gap-2">
            <Button variant={bad.length ? "outline" : "primary"} onClick={run} disabled={job.running}><FileOutput /> Create PDF</Button>
            <Button variant={bad.length ? "primary" : "outline"} onClick={print}><Printer /> Print / Save as PDF</Button>
          </div>
          <p className="text-xs text-fg-muted">{plain ? "Long lines wrap automatically. A form-feed character starts a new page." : "Create PDF rebuilds headings, paragraphs, lists, quotes, code and table text with standard fonts; images and custom styling aren't included. Print / Save as PDF keeps images and uses your browser's layout."}</p>
          <JobStatus state={job.state} onCancel={job.cancel} />
          {job.state.status === "done" && <ResultCard name={job.state.result.name} blob={job.state.result.blob} />}
        </>
      )}
    </div>
  );
}
