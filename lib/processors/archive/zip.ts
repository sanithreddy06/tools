import { Zip, ZipDeflate, ZipPassThrough, strToU8 } from "fflate";
import { sanitizeArchivePath } from "./safety";

export interface ZipInput {
  path: string;
  data: Blob | Uint8Array | string;
  lastModified?: number;
}

const STORE_EXT = /\.(jpe?g|png|webp|avif|gif|heic|mp3|m4a|aac|ogg|opus|flac|zip|gz|7z|rar|xz|bz2|zst|pdf|docx|xlsx|pptx|epub|woff2?)$/i;

/**
 * Creates a ZIP in the browser. Already-compressed formats are stored rather
 * than deflated (faster, and deflating them gains nothing). Data is fed in
 * chunks so the UI stays responsive.
 */
export async function createZip(
  entries: ZipInput[],
  opts: { level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9; signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {},
): Promise<Blob> {
  const chunks: Uint8Array[] = [];
  let failed: Error | null = null;
  const zip = new Zip((err, chunk) => {
    if (err) failed = err;
    else chunks.push(chunk);
  });
  const used = new Set<string>();
  const total = entries.reduce((s, e) => s + (typeof e.data === "string" ? e.data.length : e.data instanceof Blob ? e.data.size : e.data.byteLength), 0);
  let done = 0;
  for (const e of entries) {
    if (opts.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    let path = sanitizeArchivePath(e.path) || "file";
    if (used.has(path.toLowerCase())) {
      const dot = path.lastIndexOf(".");
      let i = 2;
      const stem = dot > 0 ? path.slice(0, dot) : path, ext = dot > 0 ? path.slice(dot) : "";
      while (used.has(`${stem} (${i})${ext}`.toLowerCase())) i++;
      path = `${stem} (${i})${ext}`;
    }
    used.add(path.toLowerCase());
    const level = opts.level ?? 6;
    const file = level === 0 || STORE_EXT.test(path) ? new ZipPassThrough(path) : new ZipDeflate(path, { level });
    if (e.lastModified) file.mtime = e.lastModified;
    zip.add(file);
    if (typeof e.data === "string") file.push(strToU8(e.data), true);
    else if (e.data instanceof Uint8Array) file.push(e.data, true);
    else {
      const reader = e.data.stream().getReader();
      for (;;) {
        const { done: end, value } = await reader.read();
        if (opts.signal?.aborted) { await reader.cancel(); throw new DOMException("Aborted", "AbortError"); }
        if (end) { file.push(new Uint8Array(0), true); break; }
        file.push(value);
        done += value.byteLength;
        opts.onProgress?.(done, total);
      }
    }
    if (failed) throw failed;
  }
  zip.end();
  if (failed) throw failed;
  return new Blob(chunks as BlobPart[], { type: "application/zip" });
}
