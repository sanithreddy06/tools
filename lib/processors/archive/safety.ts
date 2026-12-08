/**
 * Archive safety rules shared by every archive tool.
 * - No absolute paths, drive letters or ".." segments (zip-slip).
 * - Control characters and reserved names removed.
 * - Limits on entry count, total uncompressed size and compression ratio.
 */
export const LIMITS = {
  maxEntries: 20000,
  maxTotalUncompressed: 2 * 1024 ** 3, // 2 GiB
  maxEntryUncompressed: 1024 ** 3, // 1 GiB
  maxRatio: 200, // per-entry compression ratio considered a bomb
  maxDepth: 64,
};

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;

export function sanitizeArchivePath(p: string): string {
  const parts = p
    .replace(/\\/g, "/")
    .replace(/^[a-zA-Z]:/, "")
    .split("/")
    // eslint-disable-next-line no-control-regex
    .map((s) => s.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "_").trim())
    .filter((s) => s && s !== "." && s !== "..")
    .map((s) => (RESERVED.test(s) ? `_${s}` : s))
    .map((s) => s.replace(/[. ]+$/, "") || "_");
  return parts.slice(0, LIMITS.maxDepth).join("/");
}

/** True if a raw entry name tries to escape the extraction root. */
export function isTraversal(p: string): boolean {
  const n = p.replace(/\\/g, "/");
  return n.startsWith("/") || /^[a-zA-Z]:/.test(n) || n.split("/").some((s) => s === "..");
}

export interface EntryCheck { name: string; compressed: number; uncompressed: number }
export function checkEntries(entries: EntryCheck[]): { ok: boolean; problems: string[]; warnings: string[] } {
  const problems: string[] = [];
  const warnings: string[] = [];
  if (entries.length > LIMITS.maxEntries) problems.push(`The archive lists ${entries.length.toLocaleString()} entries; the limit is ${LIMITS.maxEntries.toLocaleString()}.`);
  const total = entries.reduce((s, e) => s + e.uncompressed, 0);
  if (total > LIMITS.maxTotalUncompressed) problems.push(`It would expand to ${(total / 1024 ** 3).toFixed(1)} GB, beyond the ${LIMITS.maxTotalUncompressed / 1024 ** 3} GB safety limit for in-browser extraction.`);
  const bombs = entries.filter((e) => e.uncompressed > 10 * 1024 ** 2 && e.compressed > 0 && e.uncompressed / e.compressed > LIMITS.maxRatio);
  if (bombs.length) problems.push(`${bombs.length} entr${bombs.length === 1 ? "y has" : "ies have"} an extreme compression ratio (over ${LIMITS.maxRatio}:1), a sign of a decompression bomb: ${bombs.slice(0, 3).map((b) => b.name).join(", ")}`);
  const big = entries.filter((e) => e.uncompressed > LIMITS.maxEntryUncompressed);
  if (big.length) problems.push(`${big.length} entr${big.length === 1 ? "y is" : "ies are"} larger than 1 GB uncompressed.`);
  const trav = entries.filter((e) => isTraversal(e.name));
  if (trav.length) warnings.push(`${trav.length} entr${trav.length === 1 ? "y uses" : "ies use"} unsafe paths (absolute or containing “..”). They will be extracted with the unsafe parts removed: ${trav.slice(0, 3).map((t) => t.name).join(", ")}`);
  return { ok: problems.length === 0, problems, warnings };
}
