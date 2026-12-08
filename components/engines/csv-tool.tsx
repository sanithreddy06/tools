"use client";
import * as React from "react";
import { Plus, Trash2, X } from "lucide-react";
import { TableInput, delimiterName, type LoadedTable } from "@/components/data/table-input";
import { DataGrid } from "@/components/data/data-grid";
import { Chart, chartPng, chartSvgText, type ChartKind } from "@/components/data/chart";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Segmented, Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { KeyValue } from "@/components/ui/panel";
import { DownloadButton, Section } from "@/components/tools/common";
import { toCsv, type Table } from "@/lib/processors/data/csv";
import * as Ops from "@/lib/processors/data/table-ops";
import { createZip } from "@/lib/processors/archive/zip";
import { downloadBlob } from "@/lib/files/download";
import { baseName, sanitizeFilename } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

type Mode = "view" | "duplicates" | "drop-columns" | "select-columns" | "sort" | "filter" | "merge" | "split" | "clean" | "stats" | "chart" | "edit";

function Export({ table, name, label = "Download CSV" }: { table: Table; name: string; label?: string }) {
  const [fmt, setFmt] = React.useState<"csv" | "tsv">("csv");
  const [guard, setGuard] = React.useState(true);
  const text = React.useMemo(() => toCsv(table, { delimiter: fmt === "tsv" ? "\t" : ",", guard }), [table, fmt, guard]);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <DownloadButton text={text} mime={fmt === "tsv" ? "text/tab-separated-values" : "text/csv"} filename={`${name}.${fmt}`} label={label} />
      <Select value={fmt} onChange={(e) => setFmt(e.target.value as "csv" | "tsv")} className="w-28" aria-label="Output format"><option value="csv">CSV</option><option value="tsv">TSV</option></Select>
      <Checkbox label="Protect against formula injection" checked={guard} onChange={setGuard} />
      <span className="text-sm text-fg-muted">{table.rows.length.toLocaleString()} rows × {table.headers.length} columns</span>
    </div>
  );
}

function ColumnPicker({ headers, value, onChange, ordered }: { headers: string[]; value: number[]; onChange: (v: number[]) => void; ordered?: boolean }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {headers.map((h, i) => {
          const on = value.includes(i);
          return <button key={i} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== i) : [...value, i])} className={`rounded-md border px-2.5 py-1 text-sm ${on ? "border-accent bg-accent-soft text-accent-soft-fg" : "border-border hover:bg-surface-2"}`}>{ordered && on ? `${value.indexOf(i) + 1}. ` : ""}{h}</button>;
        })}
      </div>
      <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => onChange(headers.map((_, i) => i))}>All</Button><Button size="sm" variant="ghost" onClick={() => onChange([])}>None</Button></div>
    </div>
  );
}

const ColSelect = ({ headers, value, onChange, label }: { headers: string[]; value: number; onChange: (n: number) => void; label: string }) => (
  <Field label={label}><Select value={value} onChange={(e) => onChange(+e.target.value)}>{headers.map((h, i) => <option key={i} value={i}>{h}</option>)}</Select></Field>
);

export default function CsvToolEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "view") as Mode;
  const [tables, setTables] = React.useState<LoadedTable[]>([]);
  const t = tables[0];
  return (
    <div className="space-y-5">
      <TableInput onTables={setTables} multiple={mode === "merge"} label={mode === "merge" ? "two or more CSV files" : undefined} />
      {t && t.errors.length > 0 && <Alert tone="warning">Some rows didn&apos;t parse cleanly: {t.errors.join("; ")}</Alert>}
      {t && <p className="text-sm text-fg-muted">{tables.length > 1 ? `${tables.length} files · ` : ""}{t.rows.length.toLocaleString()} rows × {t.headers.length} columns · {delimiterName(t.delimiter)}-separated</p>}
      {t && <ModePanel key={tables.map((x) => x.name + x.rows.length).join("|")} mode={mode} tables={tables} />}
    </div>
  );
}

function ModePanel({ mode, tables }: { mode: Mode; tables: LoadedTable[] }) {
  const t = tables[0];
  const name = sanitizeFilename(baseName(t.name));
  switch (mode) {
    case "view": return <ViewMode t={t} name={name} />;
    case "duplicates": return <DupMode t={t} name={name} />;
    case "drop-columns": case "select-columns": return <ColumnsMode t={t} name={name} select={mode === "select-columns"} />;
    case "sort": return <SortMode t={t} name={name} />;
    case "filter": return <FilterMode t={t} name={name} />;
    case "merge": return <MergeMode tables={tables} />;
    case "split": return <SplitMode t={t} name={name} />;
    case "clean": return <CleanMode t={t} name={name} />;
    case "stats": return <StatsMode t={t} name={name} />;
    case "chart": return <ChartMode t={t} name={name} />;
    case "edit": return <EditMode t={t} name={name} />;
  }
}

function ViewMode({ t, name }: { t: Table; name: string }) {
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<{ col: number; desc: boolean } | null>(null);
  const view = React.useMemo(() => {
    let rows = t.rows.map((r, i) => ({ r, i }));
    if (q) { const s = q.toLowerCase(); rows = rows.filter(({ r }) => r.some((c) => c.toLowerCase().includes(s))); }
    if (sort) rows.sort((a, b) => { const c = Ops.compareCells(a.r[sort.col] ?? "", b.r[sort.col] ?? ""); return sort.desc ? -c : c; });
    return { table: { headers: t.headers, rows: rows.map((x) => x.r) }, idx: rows.map((x) => x.i) };
  }, [t, q, sort]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3"><Input className="max-w-xs" placeholder="Search all cells" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />{q && <span className="text-sm text-fg-muted">{view.table.rows.length.toLocaleString()} matching rows</span>}</div>
      <DataGrid table={view.table} rowIndex={view.idx} sort={sort} onSort={(c) => setSort((s) => (s?.col === c ? (s.desc ? null : { col: c, desc: true }) : { col: c, desc: false }))} />
      <Export table={view.table} name={`${name}-view`} label="Download current view" />
    </div>
  );
}

function DupMode({ t, name }: { t: Table; name: string }) {
  const [cols, setCols] = React.useState<number[]>([]);
  const [ic, setIc] = React.useState(false);
  const [trim, setTrim] = React.useState(true);
  const d = React.useMemo(() => Ops.findDuplicates(t, cols, { ignoreCase: ic, trim }), [t, cols, ic, trim]);
  return (
    <div className="space-y-4">
      <Section title="Compare columns (none selected = whole row)"><ColumnPicker headers={t.headers} value={cols} onChange={setCols} /></Section>
      <div className="flex flex-wrap gap-4"><Checkbox label="Ignore case" checked={ic} onChange={setIc} /><Checkbox label="Ignore surrounding spaces" checked={trim} onChange={setTrim} /></div>
      <Alert tone={d.duplicates.length ? "warning" : "success"}>{d.duplicates.length ? `${d.duplicates.length.toLocaleString()} duplicate rows in ${d.groups.length.toLocaleString()} groups. The first occurrence of each is kept.` : "No duplicate rows found."}</Alert>
      {d.duplicates.length > 0 && <>
        <Section title="Duplicate rows"><DataGrid table={d.onlyDupes} rowIndex={d.duplicates} height={260} /></Section>
        <Export table={d.unique} name={`${name}-deduplicated`} label="Download without duplicates" />
        <Export table={d.onlyDupes} name={`${name}-duplicates`} label="Download only duplicates" />
      </>}
    </div>
  );
}

function ColumnsMode({ t, name, select }: { t: Table; name: string; select: boolean }) {
  const [cols, setCols] = React.useState<number[]>(select ? [] : []);
  const keep = select ? cols : t.headers.map((_, i) => i).filter((i) => !cols.includes(i));
  const keepKey = keep.join();
  const out = React.useMemo(() => Ops.selectColumns(t, keepKey ? keepKey.split(",").map(Number) : []), [t, keepKey]);
  return (
    <div className="space-y-4">
      <Section title={select ? "Click columns in the order you want them" : "Columns to remove"}><ColumnPicker headers={t.headers} value={cols} onChange={setCols} ordered={select} /></Section>
      {keep.length ? <><DataGrid table={out} height={300} /><Export table={out} name={`${name}-columns`} /></> : <p className="text-sm text-fg-muted">{select ? "Select at least one column." : "All columns would be removed."}</p>}
    </div>
  );
}

function SortMode({ t, name }: { t: Table; name: string }) {
  const [keys, setKeys] = React.useState<Ops.SortKey[]>([{ col: 0, desc: false, kind: "auto" }]);
  const out = React.useMemo(() => Ops.sortTable(t, keys), [t, keys]);
  const upd = (i: number, k: Partial<Ops.SortKey>) => setKeys((ks) => ks.map((x, j) => (j === i ? { ...x, ...k } : x)));
  return (
    <div className="space-y-4">
      {keys.map((k, i) => (
        <div key={i} className="flex flex-wrap items-end gap-3">
          <ColSelect headers={t.headers} value={k.col} onChange={(col) => upd(i, { col })} label={i ? "Then by" : "Sort by"} />
          <Field label="Order"><Select value={k.desc ? "d" : "a"} onChange={(e) => upd(i, { desc: e.target.value === "d" })}><option value="a">Ascending</option><option value="d">Descending</option></Select></Field>
          <Field label="Compare as"><Select value={k.kind} onChange={(e) => upd(i, { kind: e.target.value as Ops.SortKey["kind"] })}><option value="auto">Auto</option><option value="number">Numbers</option><option value="text">Text</option><option value="date">Dates</option></Select></Field>
          {i > 0 && <Button size="icon-sm" variant="ghost" aria-label="Remove sort key" onClick={() => setKeys((ks) => ks.filter((_, j) => j !== i))}><X /></Button>}
        </div>
      ))}
      {keys.length < 4 && <Button size="sm" variant="outline" onClick={() => setKeys((ks) => [...ks, { col: 0, desc: false, kind: "auto" }])}><Plus /> Add sort level</Button>}
      <p className="text-xs text-fg-muted">Empty cells always sort last. Equal rows keep their original order.</p>
      <DataGrid table={out} height={320} />
      <Export table={out} name={`${name}-sorted`} />
    </div>
  );
}

const OPS: [Ops.FilterOp, string][] = [["contains", "contains"], ["not-contains", "does not contain"], ["equals", "equals"], ["not-equals", "does not equal"], ["starts", "starts with"], ["ends", "ends with"], ["gt", ">"], ["gte", "≥"], ["lt", "<"], ["lte", "≤"], ["empty", "is empty"], ["not-empty", "is not empty"], ["regex", "matches regex"]];
function FilterMode({ t, name }: { t: Table; name: string }) {
  const [rules, setRules] = React.useState<Ops.FilterRule[]>([{ col: 0, op: "contains", value: "", ignoreCase: true }]);
  const [match, setMatch] = React.useState<"all" | "any">("all");
  let out: Table = t, err = "";
  try { out = Ops.filterTable(t, rules.filter((r) => r.value !== "" || r.op === "empty" || r.op === "not-empty"), match); } catch (e) { err = (e as Error).message; }
  const upd = (i: number, k: Partial<Ops.FilterRule>) => setRules((rs) => rs.map((x, j) => (j === i ? { ...x, ...k } : x)));
  return (
    <div className="space-y-4">
      {rules.length > 1 && <Segmented label="Keep rows matching" value={match} onChange={setMatch} options={[{ value: "all", label: "All rules" }, { value: "any", label: "Any rule" }]} />}
      {rules.map((r, i) => (
        <div key={i} className="flex flex-wrap items-end gap-3">
          <ColSelect headers={t.headers} value={r.col} onChange={(col) => upd(i, { col })} label="Column" />
          <Field label="Condition"><Select value={r.op} onChange={(e) => upd(i, { op: e.target.value as Ops.FilterOp })}>{OPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          {r.op !== "empty" && r.op !== "not-empty" && <Field label="Value"><Input value={r.value} onChange={(e) => upd(i, { value: e.target.value })} /></Field>}
          <Checkbox label="Ignore case" checked={r.ignoreCase ?? true} onChange={(ignoreCase) => upd(i, { ignoreCase })} />
          {rules.length > 1 && <Button size="icon-sm" variant="ghost" aria-label="Remove rule" onClick={() => setRules((rs) => rs.filter((_, j) => j !== i))}><X /></Button>}
        </div>
      ))}
      <Button size="sm" variant="outline" onClick={() => setRules((rs) => [...rs, { col: 0, op: "contains", value: "", ignoreCase: true }])}><Plus /> Add rule</Button>
      {err ? <Alert tone="danger">{err}</Alert> : <p className="text-sm">{out.rows.length.toLocaleString()} of {t.rows.length.toLocaleString()} rows match.</p>}
      <DataGrid table={out} height={320} />
      <Export table={out} name={`${name}-filtered`} />
    </div>
  );
}

function MergeMode({ tables }: { tables: LoadedTable[] }) {
  const [how, setHow] = React.useState<"stack" | "inner" | "left" | "outer">("stack");
  const [ka, setKa] = React.useState(0);
  const [kb, setKb] = React.useState(0);
  const [addSource, setAddSource] = React.useState(false);
  if (tables.length < 2) return <p className="text-sm text-fg-muted">Add at least two CSV files to merge.</p>;
  const [a, b] = tables;
  const out = how === "stack"
    ? Ops.stackTables(tables.map((x) => (addSource ? { headers: [...x.headers, "source_file"], rows: x.rows.map((r) => [...r, x.name]) } : x)))
    : Ops.joinTables(a, b, ka, kb, how);
  const mismatched = how === "stack" && tables.some((x) => x.headers.join() !== a.headers.join());
  return (
    <div className="space-y-4">
      <Segmented label="Merge type" value={how} onChange={setHow} options={[{ value: "stack", label: "Append rows" }, { value: "inner", label: "Join (matching only)" }, { value: "left", label: "Left join" }, { value: "outer", label: "Full join" }]} />
      {how === "stack" ? <Checkbox label="Add a column with the source file name" checked={addSource} onChange={setAddSource} />
        : <div className="flex flex-wrap gap-3"><ColSelect headers={a.headers} value={ka} onChange={setKa} label={`Key in ${a.name}`} /><ColSelect headers={b.headers} value={kb} onChange={setKb} label={`Key in ${b.name}`} />{tables.length > 2 && <p className="w-full text-sm text-warning">Joins use the first two files only.</p>}</div>}
      {mismatched && <Alert tone="info">The files have different headers. Columns are matched by name and missing values left empty.</Alert>}
      <DataGrid table={out} height={320} />
      <Export table={out} name="merged" />
    </div>
  );
}

function SplitMode({ t, name }: { t: Table; name: string }) {
  const [by, setBy] = React.useState<"rows" | "column">("rows");
  const [size, setSize] = React.useState("1000");
  const [col, setCol] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  let parts: { name: string; table: Table }[] = [], err = "";
  try {
    if (by === "rows") parts = Ops.splitByRows(t, Math.floor(Number(size))).map((p, i) => ({ name: `${name}-part-${i + 1}`, table: p }));
    else parts = [...Ops.splitByColumn(t, col)].map(([k, p]) => ({ name: `${name}-${sanitizeFilename(k || "empty").slice(0, 60)}`, table: p }));
    if (parts.length > 5000) throw new Error(`That would create ${parts.length.toLocaleString()} files; the limit is 5,000.`);
  } catch (e) { err = (e as Error).message; }
  const go = async () => { setBusy(true); try { downloadBlob(await createZip(parts.map((p) => ({ path: `${p.name}.csv`, data: toCsv(p.table) }))), `${name}-split.zip`); } finally { setBusy(false); } };
  return (
    <div className="space-y-4">
      <Segmented label="Split by" value={by} onChange={setBy} options={[{ value: "rows", label: "Row count" }, { value: "column", label: "Column value" }]} />
      {by === "rows" ? <Field label="Rows per file"><Input inputMode="numeric" value={size} onChange={(e) => setSize(e.target.value)} className="max-w-40" /></Field> : <ColSelect headers={t.headers} value={col} onChange={setCol} label="Column" />}
      {err ? <Alert tone="danger">{err}</Alert> : <p className="text-sm">Creates <b>{parts.length.toLocaleString()}</b> files, each with the header row.</p>}
      <KeyValue rows={parts.slice(0, 8).map((p) => [`${p.name}.csv`, `${p.table.rows.length.toLocaleString()} rows`])} />
      <Button variant="primary" disabled={!!err || !parts.length || busy} onClick={go}>Download {parts.length} files as ZIP</Button>
    </div>
  );
}

function CleanMode({ t, name }: { t: Table; name: string }) {
  const [o, setO] = React.useState<Ops.CleanOptions>({ trim: true, collapseSpaces: true, dropEmptyRows: true, dropEmptyCols: true, removeNonPrintable: true, fixNumbers: false, normaliseHeaders: "none" });
  const res = React.useMemo(() => Ops.cleanTable(t, o), [t, o]);
  const flag = (k: keyof Ops.CleanOptions, label: string) => <Checkbox label={label} checked={!!o[k]} onChange={(v) => setO((x) => ({ ...x, [k]: v }))} />;
  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2">
        {flag("trim", "Trim spaces at the start and end of cells")}{flag("collapseSpaces", "Collapse repeated spaces")}
        {flag("dropEmptyRows", "Remove empty rows")}{flag("dropEmptyCols", "Remove empty columns")}
        {flag("removeNonPrintable", "Remove invisible control characters")}{flag("fixNumbers", "Remove thousands separators from numbers")}
      </div>
      <Field label="Header style"><Select className="max-w-56" value={o.normaliseHeaders} onChange={(e) => setO((x) => ({ ...x, normaliseHeaders: e.target.value as Ops.CleanOptions["normaliseHeaders"] }))}><option value="none">Keep as is</option><option value="snake">snake_case</option><option value="lower">lowercase</option><option value="title">Title Case</option></Select></Field>
      <Alert tone={res.changes.length ? "info" : "success"}>{res.changes.length ? res.changes.join(" · ") : "Nothing to clean with these options."}</Alert>
      <DataGrid table={res.table} height={300} />
      <Export table={res.table} name={`${name}-clean`} />
    </div>
  );
}

function StatsMode({ t, name }: { t: Table; name: string }) {
  const stats = React.useMemo(() => Ops.columnStats(t), [t]);
  const f = (n?: number) => (n === undefined ? "" : Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 4 }));
  const table: Table = {
    headers: ["column", "filled", "empty", "distinct", "numeric", "min", "max", "sum", "mean", "median", "std_dev", "most_common"],
    rows: stats.map((s) => [s.name, String(s.count), String(s.empty), String(s.distinct), String(s.numeric), f(s.min), f(s.max), f(s.sum), f(s.mean), f(s.median), f(s.std), s.top.slice(0, 3).map(([v, n]) => `${v} (${n})`).join("; ")]),
  };
  return <div className="space-y-3"><DataGrid table={table} height={400} /><p className="text-xs text-fg-muted">Numeric statistics use cells that parse as numbers (thousands separators, currency symbols and % are allowed). Standard deviation is the sample deviation.</p><Export table={table} name={`${name}-stats`} label="Download statistics" /></div>;
}

function ChartMode({ t, name }: { t: Table; name: string }) {
  const numericCols = React.useMemo(() => t.headers.map((_, c) => c).filter((c) => t.rows.some((r) => Ops.cellNumber(r[c] ?? "") !== null)), [t]);
  const [kind, setKind] = React.useState<ChartKind>("bar");
  const [xCol, setX] = React.useState(0);
  const [yCols, setY] = React.useState<number[]>(numericCols.filter((c) => c !== 0).slice(0, 1));
  const [agg, setAgg] = React.useState<"sum" | "avg" | "count" | "none">("sum");
  const ref = React.useRef<SVGSVGElement>(null);
  const ysKey = (kind === "pie" ? yCols.slice(0, 1) : yCols.slice(0, 4)).join();
  const data = React.useMemo(() => {
    const ys = ysKey ? ysKey.split(",").map(Number) : [];
    const groups = new Map<string, number[][]>();
    t.rows.forEach((r, i) => {
      const k = agg === "none" ? `${r[xCol] ?? ""}\u0000${i}` : r[xCol] ?? "";
      if (!groups.has(k)) groups.set(k, ys.map(() => []));
      ys.forEach((c, j) => { const n = Ops.cellNumber(r[c] ?? ""); if (n !== null) groups.get(k)![j].push(n); });
    });
    let entries = [...groups.entries()].map(([k, vals]) => ({ label: k.split("\u0000")[0] || "(empty)", vals: vals.map((v) => agg === "count" ? v.length : agg === "avg" ? (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0) : v.reduce((a, b) => a + b, 0)) }));
    if (kind === "pie" && entries.length > 8) { entries.sort((a, b) => b.vals[0] - a.vals[0]); const rest = entries.slice(7); entries = [...entries.slice(0, 7), { label: `Other (${rest.length})`, vals: [rest.reduce((s, e) => s + e.vals[0], 0)] }]; }
    return { labels: entries.map((e) => e.label), series: ys.map((c, j) => ({ name: agg === "count" ? `Count of ${t.headers[c]}` : t.headers[c], values: entries.map((e) => e.vals[j]) })) };
  }, [t, xCol, ysKey, agg, kind]);
  const ys = ysKey ? ysKey.split(",").map(Number) : [];
  const tooMany = data.labels.length > 200;
  return (
    <div className="space-y-4">
      <Segmented label="Chart type" value={kind} onChange={setKind} options={[{ value: "bar", label: "Bar" }, { value: "line", label: "Line" }, { value: "pie", label: "Donut" }]} />
      <div className="flex flex-wrap gap-3">
        <ColSelect headers={t.headers} value={xCol} onChange={setX} label={kind === "pie" ? "Categories" : "X axis (categories)"} />
        <Field label="Combine rows with the same category"><Select value={agg} onChange={(e) => setAgg(e.target.value as typeof agg)}><option value="sum">Sum</option><option value="avg">Average</option><option value="count">Count</option><option value="none">Don&apos;t combine</option></Select></Field>
      </div>
      <Section title={kind === "pie" ? "Value column" : "Value columns (up to 4, one shared axis)"}>
        {numericCols.length ? <ColumnPicker headers={t.headers} value={yCols} onChange={(v) => setY(v.filter((c) => numericCols.includes(c)))} /> : <p className="text-sm text-fg-muted">No numeric columns found. Use “Count” to chart how often each category appears.</p>}
      </Section>
      {!ys.length ? <p className="text-sm text-fg-muted">Pick a value column.</p> : tooMany ? <Alert tone="warning">{data.labels.length.toLocaleString()} categories is too many to read in one chart. Combine rows, or filter the CSV first.</Alert> : (
        <>
          <div className="rounded-lg border border-border bg-surface p-3"><Chart ref={ref} kind={kind} labels={data.labels} series={data.series} /></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => ref.current && downloadBlob(new Blob([chartSvgText(ref.current)], { type: "image/svg+xml" }), `${name}-chart.svg`)}>Download SVG</Button>
            <Button variant="outline" onClick={async () => ref.current && downloadBlob(await chartPng(ref.current), `${name}-chart.png`)}>Download PNG</Button>
          </div>
          <Section title="Chart data"><DataGrid table={{ headers: [t.headers[xCol], ...data.series.map((s) => s.name)], rows: data.labels.map((l, i) => [l, ...data.series.map((s) => String(+s.values[i].toFixed(6)))]) }} height={220} /></Section>
        </>
      )}
    </div>
  );
}

function EditMode({ t, name }: { t: Table; name: string }) {
  const [tab, setTab] = React.useState<Table>(() => ({ headers: [...t.headers], rows: t.rows.map((r) => [...r]) }));
  const [col, setCol] = React.useState(0);
  const tooBig = t.rows.length > 50000;
  const edit = (i: number, c: number, v: string) => setTab((x) => { const rows = x.rows.slice(); rows[i] = rows[i].slice(); rows[i][c] = v; return { ...x, rows }; });
  return (
    <div className="space-y-3">
      {tooBig && <Alert tone="info">Large file: editing works, but each keystroke updates {t.rows.length.toLocaleString()} rows in memory and may feel slow.</Alert>}
      <div className="flex flex-wrap items-end gap-2">
        <Button size="sm" variant="outline" onClick={() => setTab((x) => ({ ...x, rows: [...x.rows, x.headers.map(() => "")] }))}><Plus /> Add row</Button>
        <Button size="sm" variant="outline" onClick={() => setTab((x) => ({ headers: [...x.headers, `Column ${x.headers.length + 1}`], rows: x.rows.map((r) => [...r, ""]) }))}><Plus /> Add column</Button>
        <ColSelect headers={tab.headers} value={Math.min(col, tab.headers.length - 1)} onChange={setCol} label="Column" />
        <Input className="w-40" aria-label="Rename column" value={tab.headers[col] ?? ""} onChange={(e) => setTab((x) => ({ ...x, headers: x.headers.map((h, i) => (i === col ? e.target.value : h)) }))} />
        <Button size="sm" variant="ghost" disabled={tab.headers.length < 2} onClick={() => { setTab((x) => ({ headers: x.headers.filter((_, i) => i !== col), rows: x.rows.map((r) => r.filter((_, i) => i !== col)) })); setCol(0); }}><Trash2 /> Delete column</Button>
        <Button size="sm" variant="ghost" disabled={!tab.rows.length} onClick={() => setTab((x) => ({ ...x, rows: x.rows.slice(0, -1) }))}><Trash2 /> Delete last row</Button>
      </div>
      <DataGrid table={tab} onEdit={edit} height={460} />
      <Export table={tab} name={`${name}-edited`} />
    </div>
  );
}
