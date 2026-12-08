import Papa from "papaparse";

export type Row = Record<string, string>;
export interface Table {
  headers: string[];
  rows: string[][];
}

export interface ParseOptions {
  delimiter?: string; // "" = auto
  header?: boolean;
}

/** Parses CSV/TSV text into a header + rows table. */
export function parseCsv(text: string, opts: ParseOptions = {}): Table & { delimiter: string; errors: string[] } {
  const res = Papa.parse<string[]>(text.replace(/^﻿/, ""), {
    delimiter: opts.delimiter || "",
    skipEmptyLines: "greedy",
  });
  const data = res.data;
  const errors = res.errors.slice(0, 5).map((e) => `Row ${(e.row ?? 0) + 1}: ${e.message}`);
  if (!data.length) return { headers: [], rows: [], delimiter: res.meta.delimiter, errors };
  const width = Math.max(...data.map((r) => r.length));
  const pad = (r: string[]) => (r.length < width ? [...r, ...Array(width - r.length).fill("")] : r);
  if (opts.header === false) {
    return { headers: Array.from({ length: width }, (_, i) => `Column ${i + 1}`), rows: data.map(pad), delimiter: res.meta.delimiter, errors };
  }
  const headers = pad(data[0]).map((h, i) => (h ?? "").trim() || `Column ${i + 1}`);
  return { headers: dedupeHeaders(headers), rows: data.slice(1).map(pad), delimiter: res.meta.delimiter, errors };
}

function dedupeHeaders(h: string[]): string[] {
  const seen = new Map<string, number>();
  return h.map((x) => {
    const n = seen.get(x) ?? 0;
    seen.set(x, n + 1);
    return n ? `${x}_${n + 1}` : x;
  });
}

/**
 * Neutralises CSV/formula injection: cells beginning with = + - @ tab or CR are
 * prefixed with an apostrophe so spreadsheet apps treat them as text.
 * Plain numbers like -12.5 are left alone.
 */
export function guardCell(v: string): string {
  if (/^[=+\-@\t\r]/.test(v) && !/^[-+]?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(v)) return `'${v}`;
  return v;
}

export function toCsv(table: Table, opts: { delimiter?: string; guard?: boolean; bom?: boolean; newline?: "\n" | "\r\n" } = {}): string {
  const g = opts.guard ?? true;
  const csv = Papa.unparse(
    { fields: table.headers.map((h) => (g ? guardCell(h) : h)), data: table.rows.map((r) => r.map((c) => (g ? guardCell(c ?? "") : c ?? ""))) },
    { delimiter: opts.delimiter ?? ",", newline: opts.newline ?? "\r\n", quotes: false },
  );
  return (opts.bom ? "﻿" : "") + csv;
}

export function tableToObjects(t: Table): Row[] {
  return t.rows.map((r) => Object.fromEntries(t.headers.map((h, i) => [h, r[i] ?? ""])));
}

/** Infers JS types for CSV string values. */
export function inferValue(v: string): string | number | boolean | null {
  const s = v.trim();
  if (s === "") return null;
  if (/^(true|false)$/i.test(s)) return s.toLowerCase() === "true";
  if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][-+]?\d+)?$/.test(s) && s.length < 16) return Number(s);
  return v;
}

export function csvToJson(text: string, opts: { delimiter?: string; types?: boolean; header?: boolean; indent?: number } = {}): string {
  const t = parseCsv(text, { delimiter: opts.delimiter, header: opts.header });
  const objs = t.rows.map((r) => Object.fromEntries(t.headers.map((h, i) => [h, opts.types === false ? (r[i] ?? "") : inferValue(r[i] ?? "")])));
  return JSON.stringify(objs, null, opts.indent ?? 2);
}

/** Flattens nested objects into dot-path keys: {a:{b:1}} → {"a.b":1}. Arrays of primitives are joined. */
export function flatten(obj: unknown, prefix = "", out: Record<string, unknown> = {}, depth = 0): Record<string, unknown> {
  if (depth > 20) {
    out[prefix] = JSON.stringify(obj);
    return out;
  }
  if (obj === null || typeof obj !== "object") {
    out[prefix || "value"] = obj;
    return out;
  }
  if (Array.isArray(obj)) {
    if (obj.every((x) => x === null || typeof x !== "object")) {
      out[prefix || "value"] = obj.join("; ");
      return out;
    }
    obj.forEach((v, i) => flatten(v, prefix ? `${prefix}.${i}` : String(i), out, depth + 1));
    return out;
  }
  const entries = Object.entries(obj as Record<string, unknown>);
  if (!entries.length && prefix) out[prefix] = "";
  for (const [k, v] of entries) flatten(v, prefix ? `${prefix}.${k}` : k, out, depth + 1);
  return out;
}

export function jsonToTable(json: unknown, opts: { flatten?: boolean } = {}): Table {
  let arr: unknown[];
  if (Array.isArray(json)) arr = json;
  else if (json && typeof json === "object") {
    // Find the first array property (common API shape: { data: [...] }), else treat as single row.
    const firstArr = Object.values(json).find(Array.isArray);
    arr = (firstArr as unknown[]) ?? [json];
  } else arr = [json];
  const rows = arr.map((item) =>
    opts.flatten === false
      ? item && typeof item === "object" && !Array.isArray(item)
        ? Object.fromEntries(Object.entries(item).map(([k, v]) => [k, v !== null && typeof v === "object" ? JSON.stringify(v) : v]))
        : { value: item }
      : flatten(item),
  );
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const r of rows) for (const k of Object.keys(r)) if (!seen.has(k)) { seen.add(k); headers.push(k); }
  return {
    headers,
    rows: rows.map((r) => headers.map((h) => {
      const v = (r as Record<string, unknown>)[h];
      return v === undefined || v === null ? "" : String(v);
    })),
  };
}

export function jsonToCsv(text: string, opts: { delimiter?: string; flatten?: boolean; guard?: boolean } = {}): string {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`Invalid JSON: ${(e as Error).message}`);
  }
  return toCsv(jsonToTable(data, opts), { delimiter: opts.delimiter, guard: opts.guard });
}

export function tableToMarkdown(t: Table, align: "left" | "center" | "right" | "none" = "none"): string {
  const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
  const cells = [t.headers, ...t.rows].map((r) => r.map((c) => esc(c ?? "")));
  const widths = t.headers.map((_, i) => Math.max(3, ...cells.map((r) => [...(r[i] ?? "")].length)));
  const line = (r: string[]) => "| " + r.map((c, i) => c + " ".repeat(Math.max(0, widths[i] - [...c].length))).join(" | ") + " |";
  const sep = widths.map((w) => {
    const d = "-".repeat(w);
    if (align === "left") return ":" + d.slice(1);
    if (align === "right") return d.slice(1) + ":";
    if (align === "center") return ":" + d.slice(2) + ":";
    return d;
  });
  return [line(cells[0]), "| " + sep.join(" | ") + " |", ...cells.slice(1).map(line)].join("\n");
}
