"use client";
import * as React from "react";
import type { Database, SqlJsStatic } from "sql.js";
import { Database as DbIcon, FileUp, Play, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { DataTable } from "@/components/preview/data-table";
import { DownloadButton } from "@/components/tools/common";
import { downloadBlob } from "@/lib/files/download";
import { parseCsv, toCsv } from "@/lib/processors/data/csv";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

let sqlPromise: Promise<SqlJsStatic> | null = null;
function loadSql() {
  sqlPromise ??= import("sql.js").then((m) => m.default({ locateFile: () => "/vendor/sql-wasm-browser.wasm" }));
  return sqlPromise;
}

const SEED = `CREATE TABLE cities (id INTEGER PRIMARY KEY, name TEXT, state TEXT, population INTEGER);
INSERT INTO cities (name, state, population) VALUES
  ('Mumbai', 'Maharashtra', 12442373), ('Delhi', 'Delhi', 11034555), ('Bengaluru', 'Karnataka', 8443675),
  ('Hyderabad', 'Telangana', 6809970), ('Chennai', 'Tamil Nadu', 4646732), ('Pune', 'Maharashtra', 3124458),
  ('Kolkata', 'West Bengal', 4496694), ('Ahmedabad', 'Gujarat', 5577940);`;

const SAMPLE_QUERY = `-- Try editing and press Run (Ctrl+Enter)
SELECT state, COUNT(*) AS cities, SUM(population) AS total
FROM cities
GROUP BY state
ORDER BY total DESC;`;

interface Result { columns: string[]; values: unknown[][] }

export default function SqlPlaygroundEngine(_: EngineProps) {
  const db = React.useRef<Database | null>(null);
  const [ready, setReady] = React.useState(false);
  const [loadErr, setLoadErr] = React.useState<string | null>(null);
  const [sql, setSql] = React.useState(SAMPLE_QUERY);
  const [results, setResults] = React.useState<Result[]>([]);
  const [err, setErr] = React.useState<string | null>(null);
  const [info, setInfo] = React.useState("");
  const [tables, setTables] = React.useState<{ name: string; cols: string[] }[]>([]);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const refreshTables = React.useCallback(() => {
    if (!db.current) return;
    const r = db.current.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    const names = (r[0]?.values ?? []).map((v) => String(v[0]));
    setTables(names.map((n) => ({ name: n, cols: (db.current!.exec(`PRAGMA table_info(${JSON.stringify(n)})`)[0]?.values ?? []).map((c) => `${c[1]} ${c[2]}`) })));
  }, []);

  React.useEffect(() => {
    let alive = true;
    loadSql()
      .then((SQL) => {
        if (!alive) return;
        db.current = new SQL.Database();
        db.current.run(SEED);
        setReady(true);
        refreshTables();
      })
      .catch((e) => setLoadErr(`Could not load the SQLite engine: ${(e as Error).message}`));
    return () => {
      alive = false;
      db.current?.close();
      db.current = null;
    };
  }, [refreshTables]);

  const run = () => {
    if (!db.current) return;
    setErr(null);
    const t0 = performance.now();
    try {
      const r = db.current.exec(sql);
      setResults(r);
      const changes = db.current.getRowsModified();
      setInfo(`${r.length ? `${r.length} result set${r.length > 1 ? "s" : ""}` : "No rows returned"}${changes ? ` · ${changes} row${changes === 1 ? "" : "s"} changed` : ""} · ${(performance.now() - t0).toFixed(1)} ms`);
      refreshTables();
    } catch (e) {
      setErr((e as Error).message);
      setResults([]);
    }
  };

  const importFile = async (f: File) => {
    const SQL = await loadSql();
    const head = new Uint8Array(await f.slice(0, 16).arrayBuffer());
    if (String.fromCharCode(...head).startsWith("SQLite format 3")) {
      db.current?.close();
      db.current = new SQL.Database(new Uint8Array(await f.arrayBuffer()));
      setInfo(`Opened ${f.name}`);
      refreshTables();
      return;
    }
    const t = parseCsv(await f.text());
    if (!t.headers.length) throw new Error("No rows found in that file.");
    const name = baseName(f.name).replace(/[^A-Za-z0-9_]/g, "_").replace(/^(\d)/, "t_$1") || "imported";
    const cols = t.headers.map((h) => `"${h.replace(/"/g, '""')}"`);
    const isNum = t.headers.map((_, i) => t.rows.every((r) => r[i] === "" || /^-?\d+(\.\d+)?$/.test(r[i])));
    db.current!.run(`DROP TABLE IF EXISTS "${name}"; CREATE TABLE "${name}" (${cols.map((c, i) => `${c} ${isNum[i] ? "NUMERIC" : "TEXT"}`).join(", ")});`);
    const stmt = db.current!.prepare(`INSERT INTO "${name}" VALUES (${cols.map(() => "?").join(",")})`);
    db.current!.run("BEGIN");
    for (const row of t.rows) stmt.run(row.map((v, i) => (isNum[i] && v !== "" ? Number(v) : v === "" ? null : v)));
    db.current!.run("COMMIT");
    stmt.free();
    setSql(`SELECT * FROM "${name}" LIMIT 100;`);
    setInfo(`Imported ${t.rows.length.toLocaleString()} rows into table ${name}`);
    refreshTables();
  };

  if (loadErr) return <Alert tone="danger">{loadErr}</Alert>;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-3 rounded-lg border border-border bg-surface p-3">
          <h3 className="flex items-center gap-1.5 text-[13px] font-semibold"><DbIcon className="size-4" /> Tables</h3>
          {!ready ? <p className="flex items-center gap-2 text-xs text-fg-muted"><Spinner /> Loading SQLite…</p> : tables.length === 0 ? <p className="text-xs text-fg-muted">No tables yet.</p> : (
            <ul className="space-y-2 text-xs">
              {tables.map((t) => (
                <li key={t.name}>
                  <button className="font-mono font-medium hover:text-accent" onClick={() => setSql(`SELECT * FROM "${t.name}" LIMIT 100;`)}>{t.name}</button>
                  <ul className="ml-2 font-mono text-fg-muted">{t.cols.map((c) => <li key={c}>{c}</li>)}</ul>
                </li>
              ))}
            </ul>
          )}
          <div className="space-y-1.5 border-t border-border pt-3">
            <Button size="sm" variant="outline" className="w-full" onClick={() => fileRef.current?.click()} disabled={!ready}><FileUp /> Import CSV / SQLite</Button>
            <Button size="sm" variant="ghost" className="w-full" disabled={!ready} onClick={() => db.current && downloadBlob(new Blob([db.current.export() as BlobPart], { type: "application/vnd.sqlite3" }), "database.sqlite")}><Download /> Export database</Button>
            <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.sqlite,.db,.sqlite3" className="sr-only" aria-label="Import file" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { try { await importFile(f); } catch (x) { setErr((x as Error).message); } } }} />
          </div>
        </aside>
        <div className="space-y-3">
          <div className="rounded-lg border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
              <span className="text-[13px] font-semibold">SQL <span className="font-normal text-fg-muted">SQLite dialect</span></span>
              <Button size="sm" variant="primary" onClick={run} disabled={!ready}><Play /> Run</Button>
            </div>
            <Textarea value={sql} onChange={(e) => setSql(e.target.value)} rows={9} aria-label="SQL query" className="rounded-none rounded-b-lg border-0" onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } }} />
          </div>
          {err && <Alert tone="danger" title="SQL error">{err}</Alert>}
          {info && !err && <p className="text-xs text-fg-muted" aria-live="polite">{info}</p>}
          {results.map((r, i) => (
            <div key={i} className="space-y-2">
              <div className="flex items-center justify-between text-xs text-fg-muted">
                <span>{r.values.length.toLocaleString()} row{r.values.length === 1 ? "" : "s"}</span>
                <DownloadButton size="sm" variant="outline" label="CSV" filename={`result-${i + 1}.csv`} mime="text/csv" text={toCsv({ headers: r.columns, rows: r.values.map((row) => row.map((v) => (v === null ? "" : v instanceof Uint8Array ? `<blob ${v.length} bytes>` : String(v)))) })} />
              </div>
              <DataTable headers={r.columns} rows={r.values.map((row) => row.map((v) => (v === null ? "NULL" : v instanceof Uint8Array ? `<blob ${v.length} B>` : String(v))))} height={Math.min(420, 40 + r.values.length * 32)} />
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-fg-muted">The database lives in this tab&apos;s memory (SQLite compiled to WebAssembly). Nothing is sent to a server. Export the database before closing the tab if you want to keep it.</p>
    </div>
  );
}
