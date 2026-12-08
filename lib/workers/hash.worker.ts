/// <reference lib="webworker" />
import { createHasher, type StreamAlgo } from "@/lib/processors/crypto/stream-hash";
import { toHex } from "@/lib/processors/crypto/hash";

export interface HashRequest { file: Blob; algos: StreamAlgo[] }
export type HashMessage = { type: "progress"; done: number; total: number } | { type: "done"; hashes: Partial<Record<StreamAlgo, string>> } | { type: "error"; error: string };

const NATIVE = new Set<StreamAlgo>(["SHA-1", "SHA-256", "SHA-384", "SHA-512"]);
const NATIVE_LIMIT = 64 * 1024 * 1024;
const post = (m: HashMessage) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

self.onmessage = async (e: MessageEvent<HashRequest>) => {
  const { file, algos } = e.data;
  try {
    const out: Partial<Record<StreamAlgo, string>> = {};
    // Small files: native Web Crypto is much faster for the SHA family.
    let rest = algos;
    if (file.size <= NATIVE_LIMIT && algos.some((a) => NATIVE.has(a))) {
      const buf = await file.arrayBuffer();
      for (const a of algos.filter((x) => NATIVE.has(x))) out[a] = toHex(await crypto.subtle.digest(a, buf));
      rest = algos.filter((a) => !NATIVE.has(a));
      if (rest.length) {
        const hs = rest.map(createHasher), u = new Uint8Array(buf);
        hs.forEach((h) => h.update(u));
        rest.forEach((a, i) => (out[a] = toHex(hs[i].digest())));
      }
      post({ type: "progress", done: file.size, total: file.size });
      post({ type: "done", hashes: out });
      return;
    }
    const hs = rest.map(createHasher);
    const reader = file.stream().getReader();
    let done = 0, last = 0;
    for (;;) {
      const r = await reader.read();
      if (r.done) break;
      for (const h of hs) h.update(r.value);
      done += r.value.byteLength;
      if (done - last > 8 * 1024 * 1024) { last = done; post({ type: "progress", done, total: file.size }); }
    }
    rest.forEach((a, i) => (out[a] = toHex(hs[i].digest())));
    post({ type: "done", hashes: out });
  } catch (err) {
    post({ type: "error", error: err instanceof Error ? err.message : String(err) });
  }
};
