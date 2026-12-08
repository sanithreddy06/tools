import type { RegexRequest, RegexResponse } from "./regex.worker";

/** Runs a regex in a fresh worker with a hard timeout. */
export function runRegex(req: RegexRequest, timeoutMs = 1500): { promise: Promise<RegexResponse | { ok: false; error: string; timeout: true }>; cancel: () => void } {
  const worker = new Worker(new URL("./regex.worker.ts", import.meta.url), { type: "module" });
  let timer: ReturnType<typeof setTimeout>;
  let settle: (v: RegexResponse | { ok: false; error: string; timeout: true }) => void;
  const promise = new Promise<RegexResponse | { ok: false; error: string; timeout: true }>((resolve) => {
    settle = resolve;
    timer = setTimeout(() => {
      worker.terminate();
      resolve({ ok: false, error: `Stopped after ${timeoutMs} ms. The pattern is probably backtracking catastrophically (for example nested quantifiers like (a+)+). Simplify it or make it more specific.`, timeout: true });
    }, timeoutMs);
    worker.onmessage = (e: MessageEvent<RegexResponse>) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(e.data);
    };
    worker.onerror = (e) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ ok: false, error: e.message || "Worker error" });
    };
    worker.postMessage(req);
  });
  return {
    promise,
    cancel: () => {
      clearTimeout(timer);
      worker.terminate();
      settle?.({ ok: false, error: "Cancelled", timeout: true });
    },
  };
}
