import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
import { XMLParser } from "fast-xml-parser";

/**
 * Minimal, dependency-light XLSX (Office Open XML spreadsheet) reader and writer.
 * Reads values (shared strings, inline strings, numbers, booleans, dates by
 * number format, cached formula results). Does not evaluate formulas, and
 * ignores styling, charts and macros.
 */

export type Cell = string | number | boolean | Date | null;
export interface Sheet { name: string; rows: Cell[][]; hidden?: boolean }

const MAX_XML = 200 * 1024 ** 2;
const ARRAYS = new Set(["sheet", "Relationship", "si", "r", "row", "c", "xf", "numFmt"]);
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", parseTagValue: false, parseAttributeValue: false, trimValues: false, removeNSPrefix: true, isArray: (n) => ARRAYS.has(n), processEntities: true, htmlEntities: false });

type Node = Record<string, unknown>;
const arr = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
function text(n: unknown): string {
  if (n == null) return "";
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (typeof n === "object") return text((n as Node)["#text"]);
  return "";
}
/** Rich-text or plain string item from sharedStrings or inlineStr. */
function stringItem(si: Node): string {
  if (si.t !== undefined) return text(si.t);
  return arr(si.r as Node[]).map((r) => text(r.t)).join("");
}

export function colToIndex(ref: string): number {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, "").toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
export function indexToCol(i: number): string {
  let s = "";
  for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
}

const BUILTIN_DATES = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);
function isDateFormat(code: string): boolean {
  const c = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
  return /[dmyhs]/i.test(c) && !/^[#0.,%\sE+-]*$/.test(c);
}
/** Excel serial date (1900 system) to JS Date (UTC). */
export function serialToDate(n: number, date1904 = false): Date {
  const ms = Math.round((n + (date1904 ? 1462 : 0) - 25569) * 86400000);
  return new Date(ms);
}

export function readXlsx(bytes: Uint8Array): Sheet[] {
  let total = 0;
  const files = unzipSync(bytes, {
    filter: (f) => {
      if (!/^(xl\/.*\.xml|xl\/_rels\/.*\.rels|\[Content_Types\]\.xml)$/i.test(f.name)) return false;
      total += f.originalSize;
      if (f.originalSize > MAX_XML || total > MAX_XML * 2) throw new Error("This workbook expands to more than the in-browser safety limit.");
      return true;
    },
  });
  const get = (p: string) => { const k = Object.keys(files).find((x) => x.toLowerCase() === p.toLowerCase()); return k ? strFromU8(files[k]) : null; };
  const wbXml = get("xl/workbook.xml");
  if (!wbXml) throw new Error("This isn't an Excel workbook (xl/workbook.xml is missing). Old .xls files aren't supported; save as .xlsx first.");
  const wb = parser.parse(wbXml).workbook as Node;
  const date1904 = ["1", "true"].includes(String((wb.workbookPr as Node)?.["@_date1904"] ?? ""));
  const rels = new Map<string, string>();
  for (const r of arr(((parser.parse(get("xl/_rels/workbook.xml.rels") ?? "<Relationships/>").Relationships as Node)?.Relationship) as Node[])) {
    const target = String(r["@_Target"]);
    rels.set(String(r["@_Id"]), target.startsWith("/") ? target.slice(1) : `xl/${target}`.replace(/\/\.\//g, "/"));
  }
  const ssXml = get("xl/sharedStrings.xml");
  const shared = ssXml ? arr(((parser.parse(ssXml).sst as Node)?.si) as Node[]).map(stringItem) : [];
  const dateStyles = new Set<number>();
  const stXml = get("xl/styles.xml");
  if (stXml) {
    const st = parser.parse(stXml).styleSheet as Node;
    const custom = new Map(arr(((st.numFmts as Node)?.numFmt) as Node[]).map((f) => [Number(f["@_numFmtId"]), String(f["@_formatCode"] ?? "")]));
    arr(((st.cellXfs as Node)?.xf) as Node[]).forEach((xf, i) => {
      const id = Number(xf["@_numFmtId"] ?? 0);
      if (BUILTIN_DATES.has(id) || (custom.has(id) && isDateFormat(custom.get(id)!))) dateStyles.add(i);
    });
  }
  return arr(((wb.sheets as Node)?.sheet) as Node[]).map((s) => {
    const path = rels.get(String(s["@_id"] ?? s["@_r:id"] ?? ""));
    const xml = path ? get(path) : null;
    const rows: Cell[][] = [];
    if (xml) {
      const data = ((parser.parse(xml).worksheet as Node)?.sheetData ?? {}) as Node;
      let rIdx = -1;
      for (const row of arr(data.row as Node[])) {
        rIdx = row["@_r"] ? Number(row["@_r"]) - 1 : rIdx + 1;
        if (rIdx > 1_048_575) break;
        const out: Cell[] = [];
        let cIdx = -1;
        for (const c of arr(row.c as Node[])) {
          cIdx = c["@_r"] ? colToIndex(String(c["@_r"])) : cIdx + 1;
          if (cIdx > 16383) continue;
          const t = String(c["@_t"] ?? "n"), v = text(c.v);
          let val: Cell = null;
          if (t === "s") val = shared[Number(v)] ?? "";
          else if (t === "inlineStr") val = c.is ? stringItem(c.is as Node) : "";
          else if (t === "str" || t === "e") val = v;
          else if (t === "b") val = v === "1";
          else if (t === "d") val = v ? new Date(v) : null;
          else if (v !== "") { const n = Number(v); val = dateStyles.has(Number(c["@_s"] ?? -1)) && Number.isFinite(n) ? serialToDate(n, date1904) : n; }
          out[cIdx] = val;
        }
        rows[rIdx] = Array.from(out, (x) => x ?? null);
      }
    }
    return { name: String(s["@_name"] ?? "Sheet"), hidden: s["@_state"] === "hidden" || s["@_state"] === "veryHidden", rows: Array.from(rows, (r) => r ?? []) };
  });
}

export function cellToString(c: Cell): string {
  if (c == null) return "";
  if (c instanceof Date) {
    if (isNaN(+c)) return "";
    const iso = c.toISOString();
    return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso.replace(".000Z", "Z");
  }
  return String(c);
}

// eslint-disable-next-line no-control-regex
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function safeSheetName(n: string, used: Set<string>): string {
  let base = n.replace(/[[\]:*?/\\]/g, " ").replace(/^'+|'+$/g, "").trim().slice(0, 31) || "Sheet";
  let name = base, i = 2;
  while (used.has(name.toLowerCase())) { const suf = ` (${i++})`; base = base.slice(0, 31 - suf.length); name = base + suf; }
  used.add(name.toLowerCase());
  return name;
}

const dateToSerial = (d: Date) => d.getTime() / 86400000 + 25569;

/** Writes a valid .xlsx with inline strings. Dates get a yyyy-mm-dd format. */
export function writeXlsx(sheets: Sheet[], opts: { boldHeader?: boolean } = {}): Uint8Array {
  if (!sheets.length) throw new Error("Nothing to write.");
  const used = new Set<string>();
  const names = sheets.map((s) => safeSheetName(s.name, used));
  const files: Record<string, Uint8Array> = {};
  const x = (s: string) => strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${s}`);
  files["[Content_Types].xml"] = x(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  files["_rels/.rels"] = x(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  files["xl/workbook.xml"] = x(`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`);
  files["xl/_rels/workbook.xml.rels"] = x(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  files["xl/styles.xml"] = x(`<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="164" applyNumberFormat="1"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`);
  sheets.forEach((s, si) => {
    const parts: string[] = [];
    s.rows.forEach((row, r) => {
      if (r > 1_048_575) throw new Error("Excel sheets hold at most 1,048,576 rows.");
      const cells: string[] = [];
      row.forEach((v, c) => {
        if (v == null || v === "") return;
        const ref = `${indexToCol(c)}${r + 1}`;
        const hs = opts.boldHeader && r === 0 ? ' s="2"' : "";
        if (typeof v === "number" && Number.isFinite(v)) cells.push(`<c r="${ref}"${hs}><v>${v}</v></c>`);
        else if (typeof v === "boolean") cells.push(`<c r="${ref}" t="b"${hs}><v>${v ? 1 : 0}</v></c>`);
        else if (v instanceof Date && !isNaN(+v)) cells.push(`<c r="${ref}" s="1"><v>${dateToSerial(v)}</v></c>`);
        else { const str = String(v).slice(0, 32767); cells.push(`<c r="${ref}" t="inlineStr"${hs}><is><t xml:space="preserve">${esc(str)}</t></is></c>`); }
      });
      parts.push(`<row r="${r + 1}">${cells.join("")}</row>`);
    });
    files[`xl/worksheets/sheet${si + 1}.xml`] = x(`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${parts.join("")}</sheetData></worksheet>`);
  });
  return zipSync(files, { level: 6 });
}
