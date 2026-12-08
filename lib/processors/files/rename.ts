import { sanitizeFilename } from "@/lib/files/format";

export interface RenameRule {
  pattern: string; // tokens: {name} {ext} {n} {date} {time} {parent}
  start: number; pad: number; step: number;
  find: string; replace: string; regex: boolean; ignoreCase: boolean;
  case: "keep" | "lower" | "upper" | "title" | "kebab" | "snake";
  extCase: "keep" | "lower" | "upper";
  trim: boolean;
}

export const DEFAULT_RULE: RenameRule = { pattern: "{name}", start: 1, pad: 2, step: 1, find: "", replace: "", regex: false, ignoreCase: true, case: "keep", extCase: "keep", trim: true };

function applyCase(s: string, c: RenameRule["case"]): string {
  switch (c) {
    case "lower": return s.toLowerCase();
    case "upper": return s.toUpperCase();
    case "title": return s.toLowerCase().replace(/(^|[\s_-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
    case "kebab": return s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
    case "snake": return s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "");
    default: return s;
  }
}

/** Computes new names for files; duplicates get " (2)" suffixes. Throws on invalid regex. */
export function computeNames(files: { name: string; lastModified: number; path?: string }[], r: RenameRule): string[] {
  const re = r.find ? (r.regex ? new RegExp(r.find, r.ignoreCase ? "gi" : "g") : new RegExp(r.find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), r.ignoreCase ? "gi" : "g")) : null;
  const used = new Map<string, number>();
  return files.map((f, i) => {
    const dot = f.name.lastIndexOf(".");
    const base = dot > 0 ? f.name.slice(0, dot) : f.name;
    let ext = dot > 0 ? f.name.slice(dot + 1) : "";
    const d = new Date(f.lastModified);
    const p2 = (n: number) => String(n).padStart(2, "0");
    const parent = f.path?.split("/").slice(-2, -1)[0] ?? "";
    let name = (r.pattern || "{name}")
      .replace(/\{name\}/g, base)
      .replace(/\{ext\}/g, ext)
      .replace(/\{n\}/g, String(r.start + i * r.step).padStart(r.pad, "0"))
      .replace(/\{date\}/g, `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`)
      .replace(/\{time\}/g, `${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`)
      .replace(/\{parent\}/g, parent);
    if (re) name = name.replace(re, r.replace);
    name = applyCase(name, r.case);
    if (r.trim) name = name.trim().replace(/\s+/g, " ");
    if (r.extCase === "lower") ext = ext.toLowerCase(); else if (r.extCase === "upper") ext = ext.toUpperCase();
    let full = sanitizeFilename(ext && !/\{ext\}/.test(r.pattern) ? `${name}.${ext}` : name, "file");
    const key = full.toLowerCase();
    const n = used.get(key) ?? 0;
    used.set(key, n + 1);
    if (n) { const k = full.lastIndexOf("."); full = k > 0 ? `${full.slice(0, k)} (${n + 1})${full.slice(k)}` : `${full} (${n + 1})`; }
    return full;
  });
}
