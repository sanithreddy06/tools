"use client";
import * as React from "react";
import { FileDrop } from "@/components/upload/file-drop";
import { TableInput, type LoadedTable } from "@/components/data/table-input";
import { DataGrid } from "@/components/data/data-grid";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Select, Textarea } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { CopyButton, DownloadButton } from "@/components/tools/common";
import { readXlsx, writeXlsx, cellToString, type Cell, type Sheet } from "@/lib/processors/data/xlsx";
import { toCsv, inferValue, jsonToTable, type Table } from "@/lib/processors/data/csv";
import { parseJson } from "@/lib/processors/data/structured";
import { createZip } from "@/lib/processors/archive/zip";
import { downloadBlob, readAsBytes } from "@/lib/files/download";
import { baseName, sanitizeFilename } from "@/lib/files/format";
import { errorMessage } from "@/hooks/use-job";
import { cfg, type EngineProps } from "./types";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function sheetToTable(s: Sheet, header: boolean): Table {
  const width = Math.max(0, ...s.rows.map((r) => r.length));
  const rows = s.rows.map((r) => Array.from({ length: width }, (_, i) => cellToString(r[i] ?? null)));
  if (!header || !rows.length) return { headers: Array.from({ length: width }, (_, i) => `Column ${i + 1}`), rows };
  const seen = new Map<string, number>();
  const headers = rows[0].map((h, i) => { const b = h.trim() || `Column ${i + 1}`; const n = seen.get(b) ?? 0; seen.set(b, n + 1); return n ? `${b}_${n + 1}` : b; });
  return { headers, rows: rows.slice(1) };
}

function useWorkbook(file: File | undefined) {
  const [state, setState] = React.useState<{ sheets: Sheet[] | null; err: string; loading: boolean }>({ sheets: null, err: "", loading: false });
  React.useEffect(() => {
    let live = true;
    if (!file) { setState({ sheets: null, err: "", loading: false }); return; }
    setState({ sheets: null, err: "", loading: true });
    readAsBytes(file).then((b) => readXlsx(b)).then((sheets) => live && setState({ sheets, err: "", loading: false }), (e) => live && setState({ sheets: null, err: errorMessage(e), loading: false }));
    return () => { live = false; };
  }, [file]);
  return state;
}

export default function SpreadsheetEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "view") as "view" | "to-json" | "to-csv" | "from-json" | "from-csv";
  if (mode === "from-json") return <FromJson />;
  if (mode === "from-csv") return <FromCsv />;
  return <FromXlsx mode={mode} />;
}

function FromXlsx({ mode }: { mode: "view" | "to-json" | "to-csv" }) {
  const [files, setFiles] = React.useState<File[]>([]);
  const wb = useWorkbook(files[0]);
  const [idx, setIdx] = React.useState(0);
  const [header, setHeader] = React.useState(true);
  const [types, setTypes] = React.useState(true);
  const [skipEmpty, setSkipEmpty] = React.useState(true);
  const sheet = wb.sheets?.[Math.min(idx, (wb.sheets?.length ?? 1) - 1)];
  const table = React.useMemo(() => {
    if (!sheet) return null;
    const t = sheetToTable(sheet, header);
    return skipEmpty ? { ...t, rows: t.rows.filter((r) => r.some((c) => c !== "")) } : t;
  }, [sheet, header, skipEmpty]);
  const name = files[0] ? sanitizeFilename(baseName(files[0].name)) : "sheet";
  const json = React.useMemo(() => {
    if (mode !== "to-json" || !sheet || !table) return "";
    const raw = sheet.rows.slice(header ? 1 : 0).filter((r) => !skipEmpty || r.some((c) => c != null && c !== ""));
    const val = (c: Cell) => (c instanceof Date ? cellToString(c) : c ?? null);
    const objs = raw.map((r) => Object.fromEntries(table.headers.map((h, i) => [h, types ? val(r[i] ?? null) : cellToString(r[i] ?? null)])));
    return JSON.stringify(objs, null, 2);
  }, [mode, sheet, table, header, skipEmpty, types]);

  const allCsvZip = async () => {
    const used = new Set<string>();
    const entries = wb.sheets!.map((s) => { let n = sanitizeFilename(s.name); while (used.has(n)) n += "_"; used.add(n); return { path: `${n}.csv`, data: toCsv(sheetToTable(s, false), { guard: true }).replace(/^[^\r\n]*\r?\n/, "") }; });
    downloadBlob(await createZip(entries), `${name}-sheets.zip`);
  };

  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); setIdx(0); }} kinds={["xlsx"]} accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" label="an Excel .xlsx file" />
      {wb.loading && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Reading workbook…</p>}
      {wb.err && <Alert tone="danger">{wb.err}</Alert>}
      {wb.sheets && table && (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <Field label="Worksheet"><Select value={idx} onChange={(e) => setIdx(+e.target.value)}>{wb.sheets.map((s, i) => <option key={i} value={i}>{s.name}{s.hidden ? " (hidden)" : ""}</option>)}</Select></Field>
            <Checkbox label="First row is the header" checked={header} onChange={setHeader} />
            <Checkbox label="Skip empty rows" checked={skipEmpty} onChange={setSkipEmpty} />
            {mode === "to-json" && <Checkbox label="Keep numbers and booleans as JSON types" checked={types} onChange={setTypes} />}
          </div>
          <p className="text-sm text-fg-muted">{table.rows.length.toLocaleString()} rows × {table.headers.length} columns. Formulas show their last saved result; dates are shown as ISO dates.</p>
          {mode === "to-json" ? (
            <div className="space-y-2">
              <Textarea readOnly rows={14} value={json.length > 1_000_000 ? `${json.slice(0, 1_000_000)}\n… (preview truncated; download for the full file)` : json} className="font-mono text-xs" aria-label="JSON output" />
              <div className="flex gap-2"><CopyButton text={json} /><DownloadButton text={json} mime="application/json" filename={`${name}-${sanitizeFilename(sheet!.name)}.json`} label="Download JSON" /></div>
            </div>
          ) : (
            <>
              <DataGrid table={table} />
              <div className="flex flex-wrap gap-2">
                <DownloadButton text={toCsv(table)} mime="text/csv" filename={`${name}-${sanitizeFilename(sheet!.name)}.csv`} label="Download this sheet as CSV" variant={mode === "to-csv" ? "primary" : "outline"} />
                {wb.sheets.length > 1 && <Button variant="outline" onClick={allCsvZip}>All sheets as CSV (ZIP)</Button>}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function FromCsv() {
  const [tables, setTables] = React.useState<LoadedTable[]>([]);
  const [types, setTypes] = React.useState(true);
  const [bold, setBold] = React.useState(true);
  const build = () => {
    const sheets: Sheet[] = tables.map((t) => ({ name: baseName(t.name), rows: [t.headers, ...t.rows.map((r) => r.map((c) => (types ? toCell(c) : c)))] }));
    downloadBlob(new Blob([writeXlsx(sheets, { boldHeader: bold }) as BlobPart], { type: XLSX_MIME }), `${sanitizeFilename(baseName(tables[0].name))}.xlsx`);
  };
  return (
    <div className="space-y-4">
      <TableInput onTables={setTables} multiple label="CSV files (each becomes a sheet)" />
      {tables.length > 0 && (
        <div className="space-y-3">
          <DataGrid table={tables[0]} height={280} />
          <div className="flex flex-wrap gap-4"><Checkbox label="Convert numbers and TRUE/FALSE to real values" checked={types} onChange={setTypes} /><Checkbox label="Bold header row" checked={bold} onChange={setBold} /></div>
          <p className="text-xs text-fg-muted">Leading zeros (like 007 or phone numbers) are kept as text. Cells starting with = are stored as text, not formulas.</p>
          <Button variant="primary" onClick={build}>Download .xlsx ({tables.length} sheet{tables.length === 1 ? "" : "s"})</Button>
        </div>
      )}
    </div>
  );
}

function toCell(c: string): Cell {
  if (/^0\d/.test(c.trim()) || /^\+/.test(c.trim())) return c; // keep leading zeros / phone numbers
  const v = inferValue(c);
  return v === null ? (c === "" ? null : c) : typeof v === "string" ? c : v;
}

function FromJson() {
  const [text, setText] = React.useState("");
  const [files, setFiles] = React.useState<File[]>([]);
  React.useEffect(() => { if (files[0]) files[0].text().then(setText); }, [files]);
  let table: Table | null = null, err = "";
  try { if (text.trim()) table = jsonToTable(parseJson(text), { flatten: true }); } catch (e) { err = errorMessage(e); }
  const build = () => {
    const rows: Cell[][] = [table!.headers, ...table!.rows.map((r) => r.map(toCell))];
    downloadBlob(new Blob([writeXlsx([{ name: "Data", rows }], { boldHeader: true }) as BlobPart], { type: XLSX_MIME }), `${files[0] ? sanitizeFilename(baseName(files[0].name)) : "data"}.xlsx`);
  };
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["json", "text"]} accept=".json,application/json" label="a JSON file" compact />
      <Textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder='[{"name":"Asha","age":31},{"name":"Ravi","age":28}]' className="font-mono text-xs" aria-label="JSON input" />
      {err && <Alert tone="danger">{err}</Alert>}
      {table && (
        <>
          <p className="text-sm text-fg-muted">{table.rows.length.toLocaleString()} rows × {table.headers.length} columns. Nested objects become dotted column names (address.city); lists of plain values are joined into one cell.</p>
          <DataGrid table={table} height={280} />
          <Button variant="primary" onClick={build}>Download .xlsx</Button>
        </>
      )}
    </div>
  );
}
