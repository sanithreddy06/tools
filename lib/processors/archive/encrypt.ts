import { sanitizeArchivePath } from "./safety";

/** Writes a password-protected ZIP with zip.js (AES-256 by default; ZipCrypto only on request). */
export async function createEncryptedZip(
  entries: { path: string; data: Blob }[],
  password: string,
  opts: { legacy?: boolean; level?: number; signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {},
): Promise<Blob> {
  if (!password) throw new Error("Enter a password.");
  const z = await import("@zip.js/zip.js");
  z.configure({ useWebWorkers: false });
  const writer = new z.ZipWriter(new z.BlobWriter("application/zip"));
  const total = entries.reduce((s, e) => s + e.data.size, 0);
  const used = new Set<string>();
  let done = 0;
  for (const e of entries) {
    let name = sanitizeArchivePath(e.path) || "file";
    for (let i = 2; used.has(name.toLowerCase()); i++) name = name.replace(/(\.[^./]*)?$/, (m) => ` (${i})${m}`);
    used.add(name.toLowerCase());
    await writer.add(name, new z.BlobReader(e.data), {
      password, signal: opts.signal, level: opts.level ?? 6,
      ...(opts.legacy ? { zipCrypto: true } : { encryptionStrength: 3 as const }),
      onprogress: async (d: number) => opts.onProgress?.(done + d, total),
    });
    done += e.data.size;
    opts.onProgress?.(done, total);
  }
  return writer.close();
}
