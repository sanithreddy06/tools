"use client";
import * as React from "react";
import { useAsync } from "@/hooks/use-async";
import { FileDrop } from "@/components/upload/file-drop";
import { Checkbox, Segmented, Select, Textarea } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { parseCsv, type Table } from "@/lib/processors/data/csv";
import { readAsText } from "@/lib/files/download";

export interface LoadedTable extends Table { name: string; delimiter: string; errors: string[] }

const DELIMS = [{ value: "", label: "Auto-detect" }, { value: ",", label: "Comma" }, { value: ";", label: "Semicolon" }, { value: "\t", label: "Tab" }, { value: "|", label: "Pipe" }];

/** Loads one or more CSV/TSV tables from files or pasted text. */
export function TableInput({ onTables, multiple = false, label = "a CSV or TSV file" }: { onTables: (t: LoadedTable[]) => void; multiple?: boolean; label?: string }) {
  const [src, setSrc] = React.useState<"file" | "paste">("file");
  const [files, setFiles] = React.useState<File[]>([]);
  const [text, setText] = React.useState("");
  const [delim, setDelim] = React.useState("");
  const [header, setHeader] = React.useState(true);
  const cb = React.useRef(onTables);
  React.useLayoutEffect(() => { cb.current = onTables; });

  const parsed = useAsync(async () => {
    const items = src === "paste" ? (text.trim() ? [{ name: "pasted.csv", text }] : []) : await Promise.all(files.map(async (f) => ({ name: f.name, text: await readAsText(f) })));
    const tables = items.map(({ name, text }) => ({ name, ...parseCsv(text, { delimiter: delim, header }) }));
    return { tables: tables.filter((t) => t.headers.length), empty: items.length > 0 && tables.every((t) => !t.headers.length) };
  }, [src, files, text, delim, header]);
  const busy = parsed.loading && src === "file";
  const err = parsed.error ? String((parsed.error as Error)?.message ?? parsed.error) : parsed.value?.empty ? "No rows found." : "";
  // Hand each parsed result to the parent once.
  const tables = parsed.value?.tables;
  React.useEffect(() => { if (tables) cb.current(tables); }, [tables]);

  return (
    <div className="space-y-3">
      <Segmented label="Input" value={src} onChange={setSrc} options={[{ value: "file", label: multiple ? "Files" : "File" }, { value: "paste", label: "Paste text" }]} />
      {src === "file"
        ? <FileDrop files={files} onChange={setFiles} kinds={["csv", "text"]} accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" multiple={multiple} label={label} warnAbove={100 * 1024 * 1024} />
        : <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"name,email\nAsha,asha@example.com"} className="font-mono text-xs" aria-label="CSV text" />}
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">Delimiter <Select value={delim} onChange={(e) => setDelim(e.target.value)} className="w-40">{DELIMS.map((d) => <option key={d.label} value={d.value}>{d.label}</option>)}</Select></label>
        <Checkbox label="First row is the header" checked={header} onChange={setHeader} />
        {busy && <Spinner />}
      </div>
      {err && <Alert tone="danger">{err}</Alert>}
    </div>
  );
}

export function delimiterName(d: string) { return d === "\t" ? "tab" : d === "," ? "comma" : d === ";" ? "semicolon" : d === "|" ? "pipe" : JSON.stringify(d); }
