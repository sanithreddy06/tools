import type { Detected } from "./signature";

/** For files with no binary signature: decide whether they are text, and which kind. */
export function sniffText(bytes: Uint8Array, name = ""): Detected | null {
  if (!bytes.length) return null;
  let ctrl = 0;
  for (const b of bytes.subarray(0, 8192)) if (b === 0) return null; else if (b < 9 || (b > 13 && b < 32)) ctrl++;
  if (ctrl > bytes.length * 0.02) return null;
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, Math.min(bytes.length, 65536 - 4))); }
  catch { text = new TextDecoder("windows-1252").decode(bytes.subarray(0, 65536)); }
  const s = text.replace(/^\ufeff/, "").trimStart();
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const mk = (id: string, label: string, mime: string, extensions: string[], family: Detected["family"] = "text"): Detected => ({ id, label, mime, extensions, family });
  if (/^<\?xml[^>]*>\s*(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(s) || /^<svg[\s>]/i.test(s)) return mk("svg", "SVG image", "image/svg+xml", ["svg"], "image");
  if (/^<!doctype html|^<html[\s>]/i.test(s)) return mk("html", "HTML document", "text/html", ["html", "htm"]);
  if (/^<\?xml/i.test(s)) return mk("xml", "XML document", "application/xml", ["xml"]);
  if (/^[{[]/.test(s)) { try { JSON.parse(text); return mk("json", "JSON", "application/json", ["json"]); } catch { if (bytes.length >= 65536) return mk("json", "JSON (probably)", "application/json", ["json"]); } }
  if (/^#!/.test(s)) return mk("script", "Script (shebang)", "text/x-shellscript", ["sh", "py", "pl", "rb"]);
  if (/^-----BEGIN [A-Z ]+-----/.test(s)) return mk("pem", "PEM certificate/key", "application/x-pem-file", ["pem", "crt", "key"]);
  if (/^BEGIN:VCARD/i.test(s)) return mk("vcf", "vCard", "text/vcard", ["vcf"]);
  if (/^BEGIN:VCALENDAR/i.test(s)) return mk("ics", "iCalendar", "text/calendar", ["ics"]);
  if (/^WEBVTT/.test(s)) return mk("vtt", "WebVTT subtitles", "text/vtt", ["vtt"]);
  if (/^\d+\r?\n\d\d:\d\d:\d\d,\d{3} --> /.test(s)) return mk("srt", "SubRip subtitles", "application/x-subrip", ["srt"]);
  const lines = s.split(/\r?\n/, 6).filter(Boolean);
  if (lines.length >= 2) for (const d of [",", "\t", ";"]) {
    const counts = lines.map((l) => l.split(d).length - 1);
    if (counts[0] > 0 && counts.every((c) => c === counts[0])) return d === "\t" ? mk("tsv", "Tab-separated values", "text/tab-separated-values", ["tsv"]) : mk("csv", "CSV", "text/csv", ["csv"]);
  }
  if (/^(#{1,6} |\*\*|---\n)/m.test(s) && ["md", "markdown"].includes(ext)) return mk("md", "Markdown", "text/markdown", ["md"]);
  const codeExt: Record<string, [string, string]> = { js: ["JavaScript", "text/javascript"], mjs: ["JavaScript", "text/javascript"], ts: ["TypeScript", "text/x-typescript"], css: ["CSS", "text/css"], py: ["Python", "text/x-python"], md: ["Markdown", "text/markdown"], yml: ["YAML", "application/yaml"], yaml: ["YAML", "application/yaml"], sql: ["SQL", "application/sql"], log: ["Log file", "text/plain"], ini: ["INI", "text/plain"], toml: ["TOML", "application/toml"] };
  if (codeExt[ext]) return mk(ext, `${codeExt[ext][0]} (text)`, codeExt[ext][1], [ext]);
  return mk("text", "Plain text", "text/plain", ["txt"]);
}
