/** Pure text utilities shared by many tools. All functions are synchronous and side-effect free. */

const graphemeSegmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

export function graphemes(s: string): string[] {
  return graphemeSegmenter ? Array.from(graphemeSegmenter.segment(s), (x) => x.segment) : Array.from(s);
}

export function splitWords(s: string): string[] {
  return s.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) ?? [];
}

export function splitSentences(s: string): string[] {
  const t = s.replace(/\s+/g, " ").trim();
  if (!t) return [];
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter("en", { granularity: "sentence" });
    return Array.from(seg.segment(t), (x) => x.segment.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));
  }
  return t.split(/(?<=[.!?])\s+/).filter(Boolean);
}

export function splitParagraphs(s: string): string[] {
  return s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

export interface TextStats {
  characters: number;
  charactersNoSpaces: number;
  graphemes: number;
  bytes: number;
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  blankLines: number;
  avgWordLength: number;
  avgSentenceWords: number;
  uniqueWords: number;
}

export function textStats(s: string): TextStats {
  const words = splitWords(s);
  const sentences = splitSentences(s);
  const lines = s.length ? s.split(/\r\n|\r|\n/) : [];
  const blank = lines.filter((l) => !l.trim()).length;
  return {
    characters: s.length,
    charactersNoSpaces: s.replace(/\s/g, "").length,
    graphemes: graphemes(s).length,
    bytes: new TextEncoder().encode(s).length,
    words: words.length,
    sentences: sentences.length,
    paragraphs: splitParagraphs(s).length,
    lines: lines.length,
    blankLines: blank,
    avgWordLength: words.length ? words.reduce((a, w) => a + w.length, 0) / words.length : 0,
    avgSentenceWords: sentences.length ? words.length / sentences.length : 0,
    uniqueWords: new Set(words.map((w) => w.toLowerCase())).size,
  };
}

/** Reading time in minutes at a given words-per-minute rate. */
export function readingMinutes(words: number, wpm = 230): number {
  return wpm > 0 ? words / wpm : 0;
}

export type CaseMode = "upper" | "lower" | "title" | "sentence" | "camel" | "pascal" | "snake" | "kebab" | "constant" | "dot" | "alternating" | "inverse";

const SMALL = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "in", "nor", "of", "on", "or", "per", "the", "to", "vs", "via", "with"]);

function wordsForIdent(s: string): string[] {
  return s
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}

export function sentenceCase(s: string): string {
  return s.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_, pre: string, ch: string) => pre + ch.toUpperCase());
}

export function convertCase(s: string, mode: CaseMode): string {
  switch (mode) {
    case "upper":
      return s.toUpperCase();
    case "lower":
      return s.toLowerCase();
    case "title":
      return s.toLowerCase().replace(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu, (w, offset: number) =>
        offset > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1),
      );
    case "sentence":
      return sentenceCase(s);
    case "alternating":
      return Array.from(s).map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join("");
    case "inverse":
      return Array.from(s).map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join("");
  }
  // Identifier styles operate line by line.
  return s
    .split("\n")
    .map((line) => {
      const w = wordsForIdent(line);
      if (!w.length) return line;
      switch (mode) {
        case "camel":
          return w[0] + w.slice(1).map((x) => x[0].toUpperCase() + x.slice(1)).join("");
        case "pascal":
          return w.map((x) => x[0].toUpperCase() + x.slice(1)).join("");
        case "snake":
          return w.join("_");
        case "kebab":
          return w.join("-");
        case "constant":
          return w.join("_").toUpperCase();
        case "dot":
          return w.join(".");
      }
      return line;
    })
    .join("\n");
}

export function dedupeLines(s: string, opts: { ignoreCase?: boolean; trim?: boolean; keepEmpty?: boolean } = {}): { text: string; removed: number } {
  const seen = new Set<string>();
  const out: string[] = [];
  let removed = 0;
  for (const line of s.split(/\r?\n/)) {
    let key = opts.trim ? line.trim() : line;
    if (opts.ignoreCase) key = key.toLowerCase();
    if (!key && opts.keepEmpty) {
      out.push(line);
      continue;
    }
    if (seen.has(key)) {
      removed++;
      continue;
    }
    seen.add(key);
    out.push(line);
  }
  return { text: out.join("\n"), removed };
}

export function removeExtraSpaces(s: string, opts: { trimLines?: boolean; removeBlank?: boolean; collapseBlank?: boolean; tabs?: boolean } = {}): string {
  let lines = s.split(/\r?\n/).map((l) => {
    let x = opts.tabs ? l.replace(/\t/g, " ") : l;
    x = x.replace(/ {2,}/g, " ");
    return opts.trimLines ? x.trim() : x;
  });
  if (opts.removeBlank) lines = lines.filter((l) => l.trim());
  let out = lines.join("\n");
  if (opts.collapseBlank && !opts.removeBlank) out = out.replace(/\n{3,}/g, "\n\n");
  return out;
}

export type SortMode = "alpha" | "natural" | "numeric" | "length" | "random";
export function sortLines(s: string, mode: SortMode, opts: { reverse?: boolean; ignoreCase?: boolean; random?: () => number } = {}): string {
  const lines = s.split(/\r?\n/);
  const collator = new Intl.Collator(undefined, { numeric: mode === "natural", sensitivity: opts.ignoreCase ? "base" : "variant" });
  let sorted: string[];
  if (mode === "random") {
    sorted = [...lines];
    const rnd = opts.random ?? Math.random;
    for (let i = sorted.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
    }
  } else if (mode === "numeric") {
    const num = (l: string) => {
      const m = l.match(/-?\d+(?:\.\d+)?/);
      return m ? parseFloat(m[0]) : Number.POSITIVE_INFINITY;
    };
    sorted = [...lines].sort((a, b) => num(a) - num(b) || collator.compare(a, b));
  } else if (mode === "length") {
    sorted = [...lines].sort((a, b) => a.length - b.length || collator.compare(a, b));
  } else {
    sorted = [...lines].sort(collator.compare);
  }
  if (opts.reverse && mode !== "random") sorted.reverse();
  return sorted.join("\n");
}

export function reverseText(s: string, mode: "chars" | "words" | "lines" | "each-line"): string {
  switch (mode) {
    case "chars":
      return graphemes(s).reverse().join("");
    case "words":
      return s.split(/(\s+)/).reverse().join("");
    case "lines":
      return s.split(/\r?\n/).reverse().join("\n");
    case "each-line":
      return s.split(/\r?\n/).map((l) => graphemes(l).reverse().join("")).join("\n");
  }
}

/** Cleans text pasted from PDFs, Word and the web. */
export function cleanText(
  s: string,
  opts: { invisible?: boolean; quotes?: boolean; dashes?: boolean; spaces?: boolean; joinLines?: boolean; bullets?: boolean } = {},
): string {
  let t = s.normalize("NFC");
  if (opts.invisible) t = t.replace(/[​-‍⁠﻿­]/g, "").replace(/ | | /g, " ");
  if (opts.quotes) t = t.replace(/[‘’‚′]/g, "'").replace(/[“”„″]/g, '"');
  if (opts.dashes) t = t.replace(/[–—−]/g, "-").replace(/…/g, "...");
  if (opts.bullets) t = t.replace(/^[ \t]*[•◦▪▫●○■□➢►–]\s*/gm, "- ");
  if (opts.joinLines) t = t.replace(/([^\n])\n(?!\n)/g, "$1 ").replace(/-\s(?=[a-z])/g, "");
  if (opts.spaces) t = t.replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return t;
}

const TRANSLIT: Record<string, string> = { ß: "ss", æ: "ae", ø: "o", œ: "oe", đ: "d", ł: "l", þ: "th", ð: "d", "&": " and " };
export function slugify(s: string, opts: { separator?: string; lower?: boolean; maxLength?: number } = {}): string {
  const sep = opts.separator ?? "-";
  let t = s.replace(/[ßæøœđłþð&]/gi, (c) => TRANSLIT[c.toLowerCase()] ?? c).normalize("NFKD").replace(/[̀-ͯ]/g, "");
  if (opts.lower !== false) t = t.toLowerCase();
  t = t.replace(/[^A-Za-z0-9]+/g, sep).replace(new RegExp(`^${escapeRe(sep)}+|${escapeRe(sep)}+$`, "g"), "");
  if (opts.maxLength && t.length > opts.maxLength) t = t.slice(0, opts.maxLength).replace(new RegExp(`${escapeRe(sep)}[^${escapeRe(sep)}]*$`), "");
  return t;
}

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Word frequency map, lower-cased, optional stop-word filtering. */
export const STOP_WORDS = new Set(
  "a about above after again against all am an and any are aren't as at be because been before being below between both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's will with won't would wouldn't you you'd you'll you're you've your yours yourself yourselves also just may might must shall upon us".split(" "),
);

export function wordFrequency(s: string, opts: { stopWords?: boolean; minLength?: number; n?: number } = {}): { term: string; count: number }[] {
  const words = splitWords(s.toLowerCase());
  const n = opts.n ?? 1;
  const counts = new Map<string, number>();
  for (let i = 0; i + n <= words.length; i++) {
    const gram = words.slice(i, i + n);
    if (opts.stopWords && (STOP_WORDS.has(gram[0]) || STOP_WORDS.has(gram[gram.length - 1]))) continue;
    if (gram.some((g) => g.length < (opts.minLength ?? 1))) continue;
    const key = gram.join(" ");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([term, count]) => ({ term, count })).sort((a, b) => b.count - a.count || a.term.localeCompare(b.term));
}

export function charFrequency(s: string, opts: { ignoreCase?: boolean; lettersOnly?: boolean; includeSpaces?: boolean } = {}): { term: string; count: number }[] {
  const counts = new Map<string, number>();
  for (let c of graphemes(s)) {
    if (opts.ignoreCase) c = c.toLowerCase();
    if (opts.lettersOnly && !/\p{L}/u.test(c)) continue;
    if (!opts.includeSpaces && /\s/.test(c)) continue;
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return [...counts.entries()].map(([term, count]) => ({ term, count })).sort((a, b) => b.count - a.count);
}

/**
 * Extractive summary: scores sentences by normalised content-word frequency
 * with a small position bonus, then returns the top N in original order.
 * Transparent rules only – no model.
 */
export function summarize(s: string, count = 3): { summary: string[]; scored: { sentence: string; score: number; index: number }[] } {
  const sentences = splitSentences(s);
  if (sentences.length <= count) return { summary: sentences, scored: sentences.map((sentence, index) => ({ sentence, score: 1, index })) };
  const freq = new Map<string, number>();
  for (const w of splitWords(s.toLowerCase())) if (!STOP_WORDS.has(w) && w.length > 2) freq.set(w, (freq.get(w) ?? 0) + 1);
  const max = Math.max(1, ...freq.values());
  const scored = sentences.map((sentence, index) => {
    const ws = splitWords(sentence.toLowerCase()).filter((w) => !STOP_WORDS.has(w) && w.length > 2);
    const base = ws.reduce((a, w) => a + (freq.get(w) ?? 0) / max, 0) / Math.max(4, Math.sqrt(ws.length) * 2);
    const position = index === 0 ? 0.15 : index < sentences.length * 0.2 ? 0.05 : 0;
    return { sentence, score: base + position, index };
  });
  const top = [...scored].sort((a, b) => b.score - a.score).slice(0, count).sort((a, b) => a.index - b.index);
  return { summary: top.map((x) => x.sentence), scored };
}
