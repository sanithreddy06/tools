import * as yaml from "js-yaml";
import { XMLParser, XMLBuilder, XMLValidator } from "fast-xml-parser";

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(describeJsonError(text, e as Error));
  }
}

/** Turns V8/SpiderMonkey JSON errors into "line X, column Y" messages. */
export function describeJsonError(text: string, e: Error): string {
  const m = e.message.match(/position (\d+)/) ?? e.message.match(/at line (\d+) column (\d+)/);
  let pos: number | null = null;
  if (m && m.length === 2) pos = Number(m[1]);
  if (m && m.length === 3) {
    const lines = text.split("\n");
    return `${e.message.replace(/ in JSON at.*| at line.*/, "")} at line ${m[1]}, column ${m[2]}${lines[Number(m[1]) - 1] ? `: “${lines[Number(m[1]) - 1].trim().slice(0, 60)}”` : ""}`;
  }
  if (pos === null) return e.message;
  const before = text.slice(0, pos);
  const line = before.split("\n").length;
  const col = pos - before.lastIndexOf("\n");
  return `${e.message.replace(/ in JSON at position \d+.*$/, "").replace(/\s*\(line \d+ column \d+\)/, "")} at line ${line}, column ${col}`;
}

function sortKeysDeep(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeysDeep);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeysDeep((v as Record<string, unknown>)[k])]));
  return v;
}

export function formatJson(text: string, indent: number | "tab" = 2, sortKeys = false): string {
  const v = parseJson(text);
  return JSON.stringify(sortKeys ? sortKeysDeep(v) : v, null, indent === "tab" ? "\t" : indent);
}

export function minifyJson(text: string): string {
  return JSON.stringify(parseJson(text));
}

export function jsonToYaml(text: string, indent = 2): string {
  return yaml.dump(parseJson(text), { indent, lineWidth: 120, noRefs: true });
}

export function parseYaml(text: string): unknown[] {
  const docs: unknown[] = [];
  yaml.loadAll(text, (d) => docs.push(d), { schema: yaml.CORE_SCHEMA });
  return docs;
}

export function yamlToJson(text: string, indent = 2): string {
  const docs = parseYaml(text);
  return JSON.stringify(docs.length === 1 ? docs[0] : docs, null, indent);
}

export function formatYaml(text: string, indent = 2): string {
  return parseYaml(text)
    .map((d) => yaml.dump(d, { indent, lineWidth: 120, noRefs: true }))
    .join("---\n");
}

export function validateXml(text: string): { valid: true } | { valid: false; message: string; line: number; col: number } {
  if (!text.trim()) return { valid: false, message: "Input is empty.", line: 1, col: 1 };
  const r = XMLValidator.validate(text, { allowBooleanAttributes: true });
  if (r === true) return { valid: true };
  return { valid: false, message: r.err.msg, line: r.err.line, col: r.err.col };
}

/** Pretty-prints XML using a tokenizer that preserves text, comments, CDATA and processing instructions. */
export function formatXml(text: string, indent = 2): string {
  const v = validateXml(text);
  if (!v.valid) throw new Error(`Invalid XML at line ${v.line}, column ${v.col}: ${v.message}`);
  const pad = " ".repeat(indent);
  const tokens = text.replace(/>\s+</g, "><").trim().match(/<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<![^>]*>|<\/[^>]+>|<[^>]+\/>|<[^>]+>|[^<]+/g) ?? [];
  let depth = 0;
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.startsWith("</")) {
      depth = Math.max(0, depth - 1);
      out.push(pad.repeat(depth) + t);
    } else if (t.startsWith("<?") || t.startsWith("<!") || t.endsWith("/>")) {
      out.push(pad.repeat(depth) + t);
    } else if (t.startsWith("<")) {
      // Keep <tag>text</tag> on one line.
      if (tokens[i + 1] && !tokens[i + 1].startsWith("<") && tokens[i + 2]?.startsWith("</")) {
        out.push(pad.repeat(depth) + t + tokens[i + 1].trim() + tokens[i + 2]);
        i += 2;
      } else {
        out.push(pad.repeat(depth) + t);
        depth++;
      }
    } else if (t.trim()) {
      out.push(pad.repeat(depth) + t.trim());
    }
  }
  return out.join("\n");
}

export function xmlToJson(text: string, indent = 2): string {
  const v = validateXml(text);
  if (!v.valid) throw new Error(`Invalid XML at line ${v.line}, column ${v.col}: ${v.message}`);
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", textNodeName: "#text", parseTagValue: true, processEntities: true, htmlEntities: false });
  return JSON.stringify(parser.parse(text), null, indent);
}

export function jsonToXml(text: string, root = "root", indent = 2): string {
  const v = parseJson(text);
  const safeRoot = /^[A-Za-z_][\w.-]*$/.test(root) ? root : "root";
  const wrapped = Array.isArray(v) ? { [safeRoot]: { item: v } } : v && typeof v === "object" && Object.keys(v).length === 1 ? v : { [safeRoot]: v };
  const builder = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: "@", textNodeName: "#text", format: true, indentBy: " ".repeat(indent), suppressEmptyNode: true });
  return `<?xml version="1.0" encoding="UTF-8"?>\n${builder.build(wrapped)}`.trim();
}
