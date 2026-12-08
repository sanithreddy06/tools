import type { ToolSummary } from "@/data/registry";
import { CATEGORY_MAP } from "@/data/categories";

/** Word-level synonyms so "photo" finds image tools, "colour" finds "color", etc. */
const SYNONYMS: Record<string, string[]> = {
  photo: ["image", "picture", "jpg"],
  picture: ["image", "photo"],
  pic: ["image"],
  image: ["photo", "picture"],
  img: ["image"],
  jpeg: ["jpg"],
  jpg: ["jpeg"],
  color: ["colour"],
  colour: ["color"],
  grey: ["gray"],
  gray: ["grey"],
  optimize: ["optimise", "compress"],
  optimise: ["optimize", "compress"],
  shrink: ["compress", "reduce"],
  reduce: ["compress"],
  smaller: ["compress"],
  combine: ["merge", "join"],
  join: ["merge", "combine"],
  merge: ["combine", "join"],
  cut: ["trim", "split", "crop"],
  remove: ["delete", "strip"],
  delete: ["remove"],
  strip: ["remove"],
  metadata: ["exif", "properties"],
  exif: ["metadata"],
  beautify: ["format", "formatter"],
  beautifier: ["formatter"],
  prettify: ["format", "formatter"],
  format: ["formatter"],
  lint: ["validator"],
  validate: ["validator"],
  check: ["checker", "validator"],
  convert: ["converter", "to"],
  converter: ["convert"],
  unzip: ["extract", "extractor", "zip"],
  extract: ["extractor"],
  sound: ["audio"],
  music: ["audio"],
  song: ["audio", "mp3"],
  voice: ["audio", "speech", "mic"],
  mic: ["microphone"],
  encrypt: ["password", "protect", "lock"],
  decrypt: ["unlock", "password"],
  sign: ["signature"],
  word: ["docx", "words"],
  excel: ["xlsx", "spreadsheet"],
  spreadsheet: ["excel", "xlsx", "csv"],
  powerpoint: ["pptx"],
  ebook: ["epub"],
  rupee: ["inr", "gst"],
  tax: ["gst"],
  loan: ["emi"],
  time: ["timestamp", "clock", "duration"],
  date: ["calendar", "days"],
  random: ["generator"],
  hash: ["checksum", "sha", "md5"],
  checksum: ["hash"],
};

const STOP = new Set(["a", "an", "the", "my", "for", "of", "online", "free", "tool", "tools", "file", "files", "into", "in"]);

export function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9.+#]+/g, " ")
    .split(" ")
    .map((w) => w.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean);
}

interface Indexed {
  tool: ToolSummary;
  name: string;
  nameTokens: string[];
  keywords: string[];
  keywordTokens: Set<string>;
  desc: Set<string>;
  cat: Set<string>;
  formats: Set<string>;
}

let cache: { src: ToolSummary[]; idx: Indexed[] } | null = null;

function index(tools: ToolSummary[]): Indexed[] {
  if (cache?.src === tools) return cache.idx;
  const idx = tools.map((tool) => {
    const cats = [tool.category, ...(tool.alsoIn ?? [])].map((c) => CATEGORY_MAP[c]);
    return {
      tool,
      name: tool.name.toLowerCase(),
      nameTokens: tokenize(tool.name),
      keywords: tool.keywords.map((k) => k.toLowerCase()),
      keywordTokens: new Set(tool.keywords.flatMap(tokenize)),
      desc: new Set(tokenize(tool.description)),
      cat: new Set(cats.flatMap((c) => tokenize(`${c.name} ${c.short}`))),
      formats: new Set([...tool.inputs, ...tool.outputs].flatMap(tokenize)),
    };
  });
  cache = { src: tools, idx };
  return idx;
}

function termScore(it: Indexed, term: string, prefixOk: boolean): number {
  let s = 0;
  if (it.nameTokens.includes(term)) s = Math.max(s, 10);
  else if (prefixOk && it.nameTokens.some((t) => t.startsWith(term))) s = Math.max(s, 7);
  if (it.keywordTokens.has(term)) s = Math.max(s, 6);
  else if (prefixOk && [...it.keywordTokens].some((t) => t.startsWith(term))) s = Math.max(s, 4);
  if (it.formats.has(term)) s = Math.max(s, 5);
  if (it.cat.has(term)) s = Math.max(s, 3);
  if (it.desc.has(term)) s = Math.max(s, 2);
  return s;
}

/**
 * Rank tools for a free-text query. Every (non-stop) query word must match
 * something — the word itself or one of its synonyms — so results stay
 * precise; phrase matches on the name or a keyword get a large bonus.
 */
export function searchTools(tools: ToolSummary[], query: string, limit = 50): ToolSummary[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const words = tokenize(q);
  const terms = words.filter((w) => !STOP.has(w));
  const effective = terms.length ? terms : words;
  const results: { tool: ToolSummary; score: number }[] = [];

  for (const it of index(tools)) {
    let total = 0;
    let ok = true;
    effective.forEach((term, i) => {
      if (!ok) return;
      const isLast = i === effective.length - 1;
      let s = termScore(it, term, isLast || term.length >= 3);
      for (const syn of SYNONYMS[term] ?? []) s = Math.max(s, termScore(it, syn, false) * 0.8);
      if (term === "to" || term === "and") s = Math.max(s, 0.5);
      if (s === 0) ok = false;
      total += s;
    });
    if (!ok) continue;
    if (it.name === q) total += 40;
    else if (it.name.startsWith(q)) total += 25;
    else if (it.name.includes(q)) total += 15;
    if (it.keywords.some((k) => k === q)) total += 20;
    else if (it.keywords.some((k) => k.includes(q))) total += 8;
    if (it.tool.status === "unsupported") total *= 0.5;
    results.push({ tool: it.tool, score: total });
  }
  return results.sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name)).slice(0, limit).map((r) => r.tool);
}
