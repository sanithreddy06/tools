import { checkEntries, LIMITS, sanitizeArchivePath } from "./safety";
import { detectType } from "@/lib/files/signature";

export interface ArchiveEntry {
  path: string; // raw name from the archive
  safePath: string; // sanitised for extraction
  size: number;
  compressed: number;
  date?: Date;
  dir: boolean;
  encrypted: boolean;
  read: (opts?: { password?: string; signal?: AbortSignal; onProgress?: (done: number, total: number) => void }) => Promise<Blob>;
}
export interface Archive { format: string; entries: ArchiveEntry[]; problems: string[]; warnings: string[]; encrypted: boolean; close: () => Promise<void> }

export class ArchivePasswordError extends Error {
  constructor(wrong: boolean) { super(wrong ? "That password is incorrect." : "This archive is encrypted. Enter its password."); this.name = "ArchivePasswordError"; }
}

async function zipjs() {
  const z = await import("@zip.js/zip.js");
  // Run in the page (no extra worker blobs) so the strict CSP stays simple.
  z.configure({ useWebWorkers: false });
  return z;
}

async function openZip(file: Blob): Promise<Archive> {
  const z = await zipjs();
  const reader = new z.ZipReader(new z.BlobReader(file));
  const raw = await reader.getEntries();
  const entries: ArchiveEntry[] = raw.map((e) => ({
    path: e.filename, safePath: sanitizeArchivePath(e.filename), size: e.uncompressedSize, compressed: e.compressedSize, date: e.lastModDate, dir: e.directory, encrypted: e.encrypted,
    read: async (o = {}) => {
      if (e.directory) return new Blob([]);
      try {
        return await e.getData(new z.BlobWriter(), { password: o.password, signal: o.signal, onprogress: o.onProgress ? async (d: number, t: number) => o.onProgress!(d, t) : undefined });
      } catch (err) {
        const m = String((err as Error)?.message ?? err);
        if (/password/i.test(m)) throw new ArchivePasswordError(!!o.password);
        throw new Error(`Couldn't extract ${e.filename}: ${m}`);
      }
    },
  }));
  return { format: "ZIP", entries, ...checkEntries(entries.map((e) => ({ name: e.path, compressed: e.compressed, uncompressed: e.size }))), encrypted: entries.some((e) => e.encrypted), close: () => reader.close() };
}

const td = new TextDecoder();
function cstr(b: Uint8Array, o: number, n: number) { const s = b.subarray(o, o + n); const z = s.indexOf(0); return td.decode(z >= 0 ? s.subarray(0, z) : s); }
function octal(b: Uint8Array, o: number, n: number): number {
  if (b[o] & 0x80) { let v = 0; for (let i = o + 1; i < o + n; i++) v = v * 256 + b[i]; return v; } // GNU base-256
  const s = cstr(b, o, n).trim();
  return s ? parseInt(s, 8) : 0;
}

/** Streams through a TAR (ustar/GNU/pax) reading only headers. */
async function openTar(file: Blob, format = "TAR"): Promise<Archive> {
  const entries: ArchiveEntry[] = [];
  let off = 0, longName: string | null = null, paxPath: string | null = null, zeroBlocks = 0;
  while (off + 512 <= file.size && entries.length <= LIMITS.maxEntries) {
    const h = new Uint8Array(await file.slice(off, off + 512).arrayBuffer());
    if (h.every((x) => x === 0)) { if (++zeroBlocks >= 2) break; off += 512; continue; }
    zeroBlocks = 0;
    const sum = octal(h, 148, 8);
    let calc = 0; for (let i = 0; i < 512; i++) calc += i >= 148 && i < 156 ? 32 : h[i];
    if (sum !== calc) { if (!entries.length) throw new Error("This doesn't look like a valid TAR archive (header checksum mismatch)."); break; }
    const size = octal(h, 124, 12), type = String.fromCharCode(h[156] || 48);
    const dataStart = off + 512;
    off = dataStart + Math.ceil(size / 512) * 512;
    if (type === "L") { longName = cstr(new Uint8Array(await file.slice(dataStart, dataStart + size).arrayBuffer()), 0, size); continue; }
    if (type === "x" || type === "g") {
      const pax = td.decode(await file.slice(dataStart, dataStart + Math.min(size, 65536)).arrayBuffer());
      const m = pax.match(/\d+ path=([^\n]*)\n/); if (m && type === "x") paxPath = m[1];
      continue;
    }
    const prefix = cstr(h, 345, 155), name = cstr(h, 0, 100);
    const path = paxPath ?? longName ?? (prefix && td.decode(h.subarray(257, 262)) === "ustar" ? `${prefix}/${name}` : name);
    longName = paxPath = null;
    const dir = type === "5" || path.endsWith("/");
    if (type !== "0" && type !== "\0" && type !== "7" && !dir) continue; // skip links, devices, fifos
    entries.push({
      path, safePath: sanitizeArchivePath(path), size, compressed: size, date: new Date(octal(h, 136, 12) * 1000), dir, encrypted: false,
      read: async () => file.slice(dataStart, dataStart + size),
    });
  }
  return { format, entries, ...checkEntries(entries.map((e) => ({ name: e.path, compressed: e.size, uncompressed: e.size }))), encrypted: false, close: async () => {} };
}

/** Decompresses gzip with a hard output cap (decompression-bomb protection). */
export async function gunzipCapped(file: Blob, cap = LIMITS.maxTotalUncompressed, signal?: AbortSignal, onProgress?: (n: number) => void): Promise<Blob> {
  const stream = file.stream().pipeThrough(new DecompressionStream("gzip"));
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    if (signal?.aborted) { await reader.cancel(); throw new DOMException("Aborted", "AbortError"); }
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) { await reader.cancel(); throw new Error(`Stopped: this GZIP expands beyond ${(cap / 1024 ** 3).toFixed(0)} GB, which is unsafe to handle in a browser.`); }
    if (total > 50 * 1024 ** 2 && total / Math.max(1, file.size) > 1000) { await reader.cancel(); throw new Error("Stopped: the compression ratio is over 1000:1, which indicates a decompression bomb."); }
    parts.push(value);
    onProgress?.(total);
  }
  return new Blob(parts as BlobPart[]);
}

function gzipName(head: Uint8Array, fallback: string): string {
  if (head[3] & 0x08) { let o = 10; if (head[3] & 0x04) o += 2 + (head[10] | (head[11] << 8)); const z = head.indexOf(0, o); if (z > o) return td.decode(head.subarray(o, z)); }
  return fallback.replace(/\.(gz|gzip|tgz)$/i, (m) => (m.toLowerCase() === ".tgz" ? ".tar" : ""));
}

export async function openArchive(file: File, signal?: AbortSignal, onProgress?: (n: number) => void): Promise<Archive> {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const d = detectType(head);
  if (d?.family === "archive" && d.id.startsWith("zip")) return openZip(file);
  if (["docx", "xlsx", "pptx", "epub", "jar", "apk", "odt", "ods", "odp"].includes(d?.id ?? "")) return openZip(file).then((a) => ({ ...a, format: `ZIP (${d!.label})` }));
  if (d?.id === "gzip") {
    const out = await gunzipCapped(file, LIMITS.maxTotalUncompressed, signal, onProgress);
    const inner = new Uint8Array(await out.slice(0, 512).arrayBuffer());
    if (td.decode(inner.subarray(257, 262)) === "ustar" || /\.(tgz|tar\.gz)$/i.test(file.name)) {
      try { const t = await openTar(out, "TAR.GZ"); if (t.entries.length) return t; } catch { /* not a tar */ }
    }
    const name = gzipName(head, file.name);
    const e: ArchiveEntry = { path: name, safePath: sanitizeArchivePath(name) || "file", size: out.size, compressed: file.size, dir: false, encrypted: false, read: async () => out };
    return { format: "GZIP", entries: [e], problems: [], warnings: [], encrypted: false, close: async () => {} };
  }
  if (td.decode(head.subarray(257, 262)) === "ustar" || d?.id === "tar") return openTar(file);
  if (d) throw new Error(`${d.label} archives can't be opened here.${["rar", "7z"].includes(d.id) ? " Use 7-Zip (free) on your computer." : ""}`);
  // Old v7 tar files have no magic; try anyway.
  try { const t = await openTar(file); if (t.entries.length) return t; } catch { /* fallthrough */ }
  throw new Error("This file isn't a ZIP, TAR or GZIP archive.");
}
