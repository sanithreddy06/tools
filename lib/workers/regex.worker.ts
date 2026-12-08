/// <reference lib="webworker" />
/**
 * Executes user regular expressions off the main thread. The page terminates
 * this worker if it runs too long, which protects against catastrophic
 * backtracking (ReDoS) freezing the UI.
 */
export interface RegexRequest {
  pattern: string;
  flags: string;
  text: string;
  replace?: string;
  maxMatches: number;
}
export interface RegexMatch {
  index: number;
  end: number;
  text: string;
  groups: (string | undefined)[];
  named?: Record<string, string | undefined>;
}
export type RegexResponse = { ok: true; matches: RegexMatch[]; truncated: boolean; replaced?: string } | { ok: false; error: string };

self.onmessage = (e: MessageEvent<RegexRequest>) => {
  const { pattern, flags, text, replace, maxMatches } = e.data;
  try {
    const re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
    const matches: RegexMatch[] = [];
    let truncated = false;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      matches.push({ index: m.index, end: m.index + m[0].length, text: m[0], groups: m.slice(1), named: m.groups ? { ...m.groups } : undefined });
      if (m[0] === "") re.lastIndex++;
      if (!flags.includes("g")) break;
      if (matches.length >= maxMatches) {
        truncated = true;
        break;
      }
    }
    const replaced = replace !== undefined ? text.replace(new RegExp(pattern, flags), replace) : undefined;
    (self as unknown as Worker).postMessage({ ok: true, matches, truncated, replaced } satisfies RegexResponse);
  } catch (err) {
    (self as unknown as Worker).postMessage({ ok: false, error: (err as Error).message } satisfies RegexResponse);
  }
};
