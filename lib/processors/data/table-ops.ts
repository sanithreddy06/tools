import type { Table } from "./csv";

/** Parses a cell as a number if it looks like one ("1,234.5", "₹ 20", "-3e2", "45%"). */
export function cellNumber(v: string): number | null {
  const s = v.trim().replace(/^[₹$€£¥]\s*/, "").replace(/%$/, "").replace(/(?<=\d),(?=\d{2,3}\b)/g, "");
  if (!s || !/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function compareCells(a: string, b: string, kind: "auto" | "number" | "text" | "date" = "auto"): number {
  if (a === b) return 0;
  if (a === "") return 1; // empties last
  if (b === "") return -1;
  if (kind === "number" || kind === "auto") {
    const x = cellNumber(a), y = cellNumber(b);
    if (x !== null && y !== null) return x - y;
    if (kind === "number") return x === null ? 1 : -1;
  }
  if (kind === "date") {
    const x = Date.parse(a), y = Date.parse(b);
    if (!isNaN(x) && !isNaN(y)) return x - y;
  }
  return collator.compare(a, b);
}

export interface SortKey { col: number; desc?: boolean; kind?: "auto" | "number" | "text" | "date" }
export function sortTable(t: Table, keys: SortKey[]): Table {
  const idx = t.rows.map((_, i) => i);
  idx.sort((i, j) => {
    for (const k of keys) {
      const a = t.rows[i][k.col] ?? "", b = t.rows[j][k.col] ?? "";
      if ((a === "") !== (b === "")) return a === "" ? 1 : -1; // empties last in both directions
      const c = compareCells(a, b, k.kind);
      if (c) return k.desc ? -c : c;
    }
    return i - j; // stable
  });
  return { headers: t.headers, rows: idx.map((i) => t.rows[i]) };
}

export function selectColumns(t: Table, cols: number[]): Table {
  return { headers: cols.map((c) => t.headers[c]), rows: t.rows.map((r) => cols.map((c) => r[c] ?? "")) };
}

export function findDuplicates(t: Table, cols: number[] | null, opts: { ignoreCase?: boolean; trim?: boolean } = {}) {
  const use = cols?.length ? cols : t.headers.map((_, i) => i);
  const key = (r: string[]) => use.map((c) => { let v = r[c] ?? ""; if (opts.trim) v = v.trim(); if (opts.ignoreCase) v = v.toLowerCase(); return v; }).join("\u0000");
  const first = new Map<string, number>();
  const dupes: number[] = [];
  const groups = new Map<string, number[]>();
  t.rows.forEach((r, i) => {
    const k = key(r);
    if (first.has(k)) { dupes.push(i); groups.get(k)!.push(i); } else { first.set(k, i); groups.set(k, [i]); }
  });
  const dupSet = new Set(dupes);
  return {
    duplicates: dupes,
    groups: [...groups.values()].filter((g) => g.length > 1),
    unique: { headers: t.headers, rows: t.rows.filter((_, i) => !dupSet.has(i)) } as Table,
    onlyDupes: { headers: t.headers, rows: t.rows.filter((_, i) => dupSet.has(i)) } as Table,
  };
}

export type FilterOp = "contains" | "not-contains" | "equals" | "not-equals" | "starts" | "ends" | "gt" | "gte" | "lt" | "lte" | "empty" | "not-empty" | "regex";
export interface FilterRule { col: number; op: FilterOp; value: string; ignoreCase?: boolean }
export function compileRule(r: FilterRule): (row: string[]) => boolean {
  const ic = r.ignoreCase ?? true;
  const norm = (s: string) => (ic ? s.toLowerCase() : s);
  const v = norm(r.value);
  let re: RegExp | null = null;
  if (r.op === "regex") {
    if (r.value.length > 500) throw new Error("Regex is too long.");
    re = new RegExp(r.value, ic ? "i" : ""); // throws on invalid; caller shows message
  }
  const n = cellNumber(r.value);
  return (row) => {
    const raw = row[r.col] ?? "";
    const c = norm(raw);
    switch (r.op) {
      case "contains": return c.includes(v);
      case "not-contains": return !c.includes(v);
      case "equals": return c === v;
      case "not-equals": return c !== v;
      case "starts": return c.startsWith(v);
      case "ends": return c.endsWith(v);
      case "empty": return raw.trim() === "";
      case "not-empty": return raw.trim() !== "";
      case "regex": return re!.test(raw.slice(0, 10000));
      default: {
        const x = cellNumber(raw);
        const cmp = x !== null && n !== null ? x - n : compareCells(raw, r.value);
        if (x === null && n !== null) return false;
        return r.op === "gt" ? cmp > 0 : r.op === "gte" ? cmp >= 0 : r.op === "lt" ? cmp < 0 : cmp <= 0;
      }
    }
  };
}
export function filterTable(t: Table, rules: FilterRule[], match: "all" | "any" = "all"): Table {
  const fns = rules.map(compileRule);
  if (!fns.length) return t;
  return { headers: t.headers, rows: t.rows.filter((r) => (match === "all" ? fns.every((f) => f(r)) : fns.some((f) => f(r)))) };
}

export function splitByRows(t: Table, size: number): Table[] {
  if (!(size >= 1)) throw new Error("Rows per file must be at least 1.");
  const out: Table[] = [];
  for (let i = 0; i < t.rows.length; i += size) out.push({ headers: t.headers, rows: t.rows.slice(i, i + size) });
  return out;
}
export function splitByColumn(t: Table, col: number): Map<string, Table> {
  const m = new Map<string, Table>();
  for (const r of t.rows) {
    const k = r[col] ?? "";
    if (!m.has(k)) m.set(k, { headers: t.headers, rows: [] });
    m.get(k)!.rows.push(r);
  }
  return m;
}

export interface CleanOptions { trim?: boolean; collapseSpaces?: boolean; dropEmptyRows?: boolean; dropEmptyCols?: boolean; normaliseHeaders?: "none" | "snake" | "lower" | "title"; removeNonPrintable?: boolean; fixNumbers?: boolean }
export function cleanTable(t: Table, o: CleanOptions): { table: Table; changes: string[] } {
  const changes: string[] = [];
  let cells = 0;
  let rows = t.rows.map((r) => r.map((c) => {
    let v = c ?? "";
    const before = v;
    // eslint-disable-next-line no-control-regex
    if (o.removeNonPrintable) v = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‍﻿]/g, "");
    if (o.trim) v = v.trim();
    if (o.collapseSpaces) v = v.replace(/[ \t ]+/g, " ");
    if (o.fixNumbers) { const n = cellNumber(v); if (n !== null && /,/.test(v) && !/[₹$€£¥%]/.test(v)) v = String(n); }
    if (v !== before) cells++;
    return v;
  }));
  if (cells) changes.push(`${cells.toLocaleString()} cells changed`);
  let headers = [...t.headers];
  if (o.dropEmptyRows) {
    const n = rows.length;
    rows = rows.filter((r) => r.some((c) => c.trim() !== ""));
    if (n - rows.length) changes.push(`${(n - rows.length).toLocaleString()} empty rows removed`);
  }
  if (o.dropEmptyCols) {
    const keep = headers.map((_, i) => rows.some((r) => (r[i] ?? "").trim() !== ""));
    const dropped = keep.filter((k) => !k).length;
    if (dropped) { headers = headers.filter((_, i) => keep[i]); rows = rows.map((r) => r.filter((_, i) => keep[i])); changes.push(`${dropped} empty columns removed`); }
  }
  if (o.normaliseHeaders && o.normaliseHeaders !== "none") {
    const f = o.normaliseHeaders === "snake" ? (h: string) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "")
      : o.normaliseHeaders === "lower" ? (h: string) => h.trim().toLowerCase()
      : (h: string) => h.trim().toLowerCase().replace(/(^|[\s_-])\p{L}/gu, (m) => m.toUpperCase());
    const nh = headers.map((h, i) => f(h) || `column_${i + 1}`);
    if (nh.join() !== headers.join()) changes.push("headers normalised");
    headers = nh;
  }
  return { table: { headers, rows }, changes };
}

export interface ColumnStats { name: string; count: number; empty: number; distinct: number; numeric: number; min?: number; max?: number; mean?: number; median?: number; std?: number; sum?: number; top: [string, number][]; minLen: number; maxLen: number }
export function columnStats(t: Table): ColumnStats[] {
  return t.headers.map((name, c) => {
    const freq = new Map<string, number>();
    const nums: number[] = [];
    let empty = 0, minLen = Infinity, maxLen = 0;
    for (const r of t.rows) {
      const v = r[c] ?? "";
      if (v.trim() === "") { empty++; continue; }
      freq.set(v, (freq.get(v) ?? 0) + 1);
      minLen = Math.min(minLen, v.length); maxLen = Math.max(maxLen, v.length);
      const n = cellNumber(v); if (n !== null) nums.push(n);
    }
    const s: ColumnStats = { name, count: t.rows.length - empty, empty, distinct: freq.size, numeric: nums.length, top: [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5), minLen: minLen === Infinity ? 0 : minLen, maxLen };
    if (nums.length) {
      nums.sort((a, b) => a - b);
      const sum = nums.reduce((a, b) => a + b, 0), mean = sum / nums.length;
      const mid = nums.length >> 1;
      s.min = nums[0]; s.max = nums[nums.length - 1]; s.sum = sum; s.mean = mean;
      s.median = nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
      s.std = nums.length > 1 ? Math.sqrt(nums.reduce((a, x) => a + (x - mean) ** 2, 0) / (nums.length - 1)) : 0;
    }
    return s;
  });
}

/** Stacks tables, aligning columns by header name (union of headers). */
export function stackTables(ts: Table[]): Table {
  const headers: string[] = [];
  for (const t of ts) for (const h of t.headers) if (!headers.includes(h)) headers.push(h);
  const rows: string[][] = [];
  for (const t of ts) {
    const map = headers.map((h) => t.headers.indexOf(h));
    for (const r of t.rows) rows.push(map.map((i) => (i < 0 ? "" : r[i] ?? "")));
  }
  return { headers, rows };
}

/** Joins two tables on key columns. */
export function joinTables(a: Table, b: Table, ka: number, kb: number, how: "inner" | "left" | "outer"): Table {
  const bIdx = new Map<string, number[]>();
  b.rows.forEach((r, i) => { const k = r[kb] ?? ""; if (!bIdx.has(k)) bIdx.set(k, []); bIdx.get(k)!.push(i); });
  const bCols = b.headers.map((_, i) => i).filter((i) => i !== kb);
  const headers = [...a.headers, ...bCols.map((i) => (a.headers.includes(b.headers[i]) ? `${b.headers[i]}_2` : b.headers[i]))];
  const rows: string[][] = [];
  const usedB = new Set<number>();
  for (const r of a.rows) {
    const m = bIdx.get(r[ka] ?? "");
    if (m) for (const j of m) { usedB.add(j); rows.push([...r, ...bCols.map((c) => b.rows[j][c] ?? "")]); }
    else if (how !== "inner") rows.push([...r, ...bCols.map(() => "")]);
  }
  if (how === "outer") b.rows.forEach((r, j) => {
    if (usedB.has(j)) return;
    const row = a.headers.map(() => ""); row[ka] = r[kb] ?? "";
    rows.push([...row, ...bCols.map((c) => r[c] ?? "")]);
  });
  return { headers, rows };
}
