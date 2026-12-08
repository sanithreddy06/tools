"use client";
import * as React from "react";
import { FileOutput, Printer } from "lucide-react";
import { TableInput, type LoadedTable } from "@/components/data/table-input";
import { DataGrid } from "@/components/data/data-grid";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { tableToPdf, unsupportedChars } from "@/lib/processors/pdf/layout";
import { printHtml, escapeHtml } from "@/lib/files/print";
import { baseName, sanitizeFilename } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function TablePdfEngine(_: EngineProps) {
  const [tables, setTables] = React.useState<LoadedTable[]>([]);
  const t = tables[0];
  const [title, setTitle] = React.useState("");
  const [size, setSize] = React.useState("A4");
  const [landscape, setLandscape] = React.useState(true);
  const [font, setFont] = React.useState("9");
  const [zebra, setZebra] = React.useState(true);
  const [numbers, setNumbers] = React.useState(true);
  const job = useJob<{ name: string; blob: Blob }>();
  const bad = React.useMemo(() => (t ? unsupportedChars([t.headers.join(" "), ...t.rows.slice(0, 20000).map((r) => r.join(" ")), title].join("\n")) : []), [t, title]);
  const name = t ? sanitizeFilename(baseName(t.name)) : "table";
  const run = () => job.run(async () => ({ name: `${name}.pdf`, blob: await tableToPdf(t, { title, pageSize: size, landscape, fontSize: Number(font), zebra, pageNumbers: numbers }) }));
  const print = () => printHtml(`${title ? `<h2>${escapeHtml(title)}</h2>` : ""}<table><thead><tr>${t.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r, i) => `<tr${zebra && i % 2 ? ' style="background:#f3f3f3"' : ""}>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`, { title: title || name, landscape, pageSize: size, css: `body{font-size:${font}pt}` });
  return (
    <div className="space-y-4">
      <TableInput onTables={(x) => { setTables(x); job.reset(); }} />
      {t && (
        <>
          <DataGrid table={t} height={240} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Title (optional)"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <Field label="Page size"><Select value={size} onChange={(e) => setSize(e.target.value)}>{["A4", "A3", "Letter", "Legal"].map((s) => <option key={s}>{s}</option>)}</Select></Field>
            <Field label="Font size (pt)"><Select value={font} onChange={(e) => setFont(e.target.value)}>{["7", "8", "9", "10", "11", "12"].map((s) => <option key={s}>{s}</option>)}</Select></Field>
            <div className="flex flex-col gap-2 pt-6"><Checkbox label="Landscape" checked={landscape} onChange={setLandscape} /></div>
          </div>
          <div className="flex flex-wrap gap-4"><Checkbox label="Striped rows" checked={zebra} onChange={setZebra} /><Checkbox label="Page numbers" checked={numbers} onChange={setNumbers} /></div>
          {bad.length > 0 && <Alert tone="warning">This data has characters the built-in PDF fonts can&apos;t show ({bad.slice(0, 8).join(" ")}). They would print as “?”. Use <b>Print / Save as PDF</b> instead, which uses your device&apos;s fonts.</Alert>}
          <p className="text-xs text-fg-muted">Header rows repeat on every page. Wide tables shrink the text (down to 6 pt) and wrap long cells.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant={bad.length ? "outline" : "primary"} onClick={run} disabled={job.running}><FileOutput /> Create PDF</Button>
            <Button variant={bad.length ? "primary" : "outline"} onClick={print}><Printer /> Print / Save as PDF</Button>
          </div>
          <JobStatus state={job.state} onCancel={job.cancel} />
          {job.state.status === "done" && <ResultCard name={job.state.result.name} blob={job.state.result.blob} />}
        </>
      )}
    </div>
  );
}
