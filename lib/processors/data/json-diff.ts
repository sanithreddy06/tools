export type DiffKind = "added" | "removed" | "changed" | "type";
export interface JsonChange { path: string; kind: DiffKind; before?: unknown; after?: unknown }

const typeOf = (v: unknown) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
const key = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? `.${k}` : `[${JSON.stringify(k)}]`);

export interface DiffOptions { ignoreOrder?: boolean; ignoreCase?: boolean; numericTolerance?: number; ignoreKeys?: string[]; maxChanges?: number }

/** Structural JSON diff. Paths use JS-style notation: $.a.b[2]["odd key"]. */
export function diffJson(a: unknown, b: unknown, o: DiffOptions = {}): JsonChange[] {
  const out: JsonChange[] = [];
  const max = o.maxChanges ?? 10000;
  const ignore = new Set(o.ignoreKeys ?? []);
  const eqPrim = (x: unknown, y: unknown) => {
    if (typeof x === "number" && typeof y === "number" && o.numericTolerance) return Math.abs(x - y) <= o.numericTolerance;
    if (typeof x === "string" && typeof y === "string" && o.ignoreCase) return x.toLowerCase() === y.toLowerCase();
    return Object.is(x, y);
  };
  const canon = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, (x as Record<string, unknown>)[k]])) : x));
  const walk = (x: unknown, y: unknown, p: string, depth: number) => {
    if (out.length >= max) return;
    if (depth > 200) throw new Error("JSON is nested too deeply to compare.");
    const tx = typeOf(x), ty = typeOf(y);
    if (tx !== ty) { out.push({ path: p, kind: "type", before: x, after: y }); return; }
    if (tx === "array") {
      const xa = x as unknown[], ya = y as unknown[];
      if (o.ignoreOrder) {
        const counts = new Map<string, number>();
        for (const v of ya) { const k = canon(v); counts.set(k, (counts.get(k) ?? 0) + 1); }
        const removed: unknown[] = [];
        for (const v of xa) { const k = canon(v); const n = counts.get(k) ?? 0; if (n) counts.set(k, n - 1); else removed.push(v); }
        removed.forEach((v) => out.push({ path: `${p}[*]`, kind: "removed", before: v }));
        for (const v of ya) { const k = canon(v); const n = counts.get(k) ?? 0; if (n) { counts.set(k, n - 1); out.push({ path: `${p}[*]`, kind: "added", after: v }); } }
        return;
      }
      const n = Math.max(xa.length, ya.length);
      for (let i = 0; i < n; i++) {
        if (i >= xa.length) out.push({ path: `${p}[${i}]`, kind: "added", after: ya[i] });
        else if (i >= ya.length) out.push({ path: `${p}[${i}]`, kind: "removed", before: xa[i] });
        else walk(xa[i], ya[i], `${p}[${i}]`, depth + 1);
      }
      return;
    }
    if (tx === "object") {
      const xo = x as Record<string, unknown>, yo = y as Record<string, unknown>;
      for (const k of Object.keys(xo)) {
        if (ignore.has(k)) continue;
        if (!Object.prototype.hasOwnProperty.call(yo, k)) out.push({ path: p + key(k), kind: "removed", before: xo[k] });
        else walk(xo[k], yo[k], p + key(k), depth + 1);
      }
      for (const k of Object.keys(yo)) if (!ignore.has(k) && !Object.prototype.hasOwnProperty.call(xo, k)) out.push({ path: p + key(k), kind: "added", after: yo[k] });
      return;
    }
    if (!eqPrim(x, y)) out.push({ path: p, kind: "changed", before: x, after: y });
  };
  walk(a, b, "$", 0);
  return out;
}
