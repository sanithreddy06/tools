import type { HashMessage, HashRequest } from "./hash.worker";
import type { StreamAlgo } from "@/lib/processors/crypto/stream-hash";

/** Hashes a file in a dedicated worker. Abort terminates the worker immediately. */
export function hashFile(file: Blob, algos: StreamAlgo[], opts: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {}): Promise<Partial<Record<StreamAlgo, string>>> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./hash.worker.ts", import.meta.url), { type: "module" });
    const stop = () => { worker.terminate(); reject(new DOMException("Cancelled", "AbortError")); };
    if (opts.signal?.aborted) return stop();
    opts.signal?.addEventListener("abort", stop, { once: true });
    worker.onmessage = (e: MessageEvent<HashMessage>) => {
      const m = e.data;
      if (m.type === "progress") opts.onProgress?.(m.done, m.total);
      else { worker.terminate(); opts.signal?.removeEventListener("abort", stop); if (m.type === "done") resolve(m.hashes); else reject(new Error(m.error)); }
    };
    worker.onerror = (e) => { worker.terminate(); reject(new Error(e.message || "Hashing failed")); };
    worker.postMessage({ file, algos } satisfies HashRequest);
  });
}
