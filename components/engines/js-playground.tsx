"use client";
import * as React from "react";
import { Play, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { useLocalStore } from "@/hooks/use-local-store";
import { cn } from "@/lib/utils/cn";
import type { EngineProps } from "./types";

/**
 * Isolation model:
 *  1. Code runs inside an <iframe sandbox="allow-scripts"> (no allow-same-origin),
 *     so it gets an opaque origin and cannot read this site's storage, cookies or DOM.
 *  2. Inside that frame, the code runs in a Web Worker created from a blob URL,
 *     so infinite loops can be terminated without freezing the page.
 *  3. Messages are accepted only from that frame's window.
 */
const HARNESS = `<!doctype html><meta charset="utf-8"><script>
let worker = null, timer = null;
const send = (m) => parent.postMessage(m, "*");
const WORKER_PRELUDE = ${JSON.stringify(`
const fmt = (v, d = 0) => {
  try {
    if (typeof v === "string") return d ? JSON.stringify(v) : v;
    if (typeof v === "function") return "ƒ " + (v.name || "anonymous") + "()";
    if (typeof v === "bigint") return v + "n";
    if (typeof v === "symbol") return v.toString();
    if (v instanceof Error) return v.name + ": " + v.message;
    if (v instanceof Map) return "Map(" + v.size + ") " + fmt(Object.fromEntries(v), d + 1);
    if (v instanceof Set) return "Set(" + v.size + ") " + fmt([...v], d + 1);
    if (v && typeof v === "object") { const seen = new WeakSet(); return JSON.stringify(v, (k, x) => { if (typeof x === "bigint") return x + "n"; if (x && typeof x === "object") { if (seen.has(x)) return "[Circular]"; seen.add(x); } if (typeof x === "function") return "ƒ " + (x.name || "anonymous"); if (x === undefined) return "undefined"; return x; }, 2); }
    return String(v);
  } catch (e) { return String(v); }
};
for (const level of ["log", "info", "warn", "error", "debug", "table"]) {
  console[level] = (...args) => postMessage({ type: "log", level, text: args.map((a) => fmt(a)).join(" ") });
}
self.onerror = (msg) => { postMessage({ type: "log", level: "error", text: String(msg) }); };
self.onunhandledrejection = (e) => { postMessage({ type: "log", level: "error", text: "Unhandled rejection: " + fmt(e.reason) }); };
`)};
window.addEventListener("message", (e) => {
  if (e.source !== parent) return;
  const { type, code, timeout } = e.data || {};
  if (type === "stop") { if (worker) { worker.terminate(); worker = null; clearTimeout(timer); send({ type: "done", stopped: true }); } return; }
  if (type !== "run") return;
  if (worker) worker.terminate();
  const src = WORKER_PRELUDE + "\\n(async () => {\\n" + code + "\\n})().then((r) => { if (r !== undefined) console.log(r); postMessage({ type: 'done' }); }, (e) => { postMessage({ type: 'log', level: 'error', text: (e && e.stack) ? String(e.stack).split('\\\\n').slice(0, 3).join('\\\\n') : String(e) }); postMessage({ type: 'done' }); });";
  let url;
  try {
    url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
    worker = new Worker(url);
  } catch (err) { send({ type: "log", level: "error", text: "Could not start sandbox worker: " + err }); send({ type: "done" }); return; }
  const t0 = performance.now();
  worker.onmessage = (m) => { if (m.data.type === "done") { clearTimeout(timer); worker.terminate(); worker = null; URL.revokeObjectURL(url); send({ type: "done", ms: performance.now() - t0 }); } else send(m.data); };
  worker.onerror = (ev) => { ev.preventDefault(); send({ type: "log", level: "error", text: (ev.message || "Error") + "" }); clearTimeout(timer); worker.terminate(); worker = null; send({ type: "done" }); };
  timer = setTimeout(() => { if (worker) { worker.terminate(); worker = null; send({ type: "log", level: "error", text: "Stopped after " + (timeout / 1000) + " s (time limit). Check for infinite loops." }); send({ type: "done", stopped: true }); } }, timeout);
});
send({ type: "ready" });
</script>`;

const SAMPLE = `// Runs in an isolated sandbox. console.log output appears below.
const prices = [120, 80, 250, 40];
const total = prices.reduce((a, b) => a + b, 0);
console.log("Total:", total.toLocaleString("en-IN", { style: "currency", currency: "INR" }));

const words = "the quick brown fox jumps over the lazy dog".split(" ");
console.table(words.map((w) => ({ word: w, length: w.length })));

await new Promise((r) => setTimeout(r, 300));
console.log("Async works too ✓");
`;

type Line = { level: string; text: string };

export default function JsPlaygroundEngine(_: EngineProps) {
  const [code, setCode] = useLocalStore<string>("js-playground:code", SAMPLE);
  const [lines, setLines] = React.useState<Line[]>([]);
  const [running, setRunning] = React.useState(false);
  const [ready, setReady] = React.useState(false);
  const [info, setInfo] = React.useState<string>("");
  const frame = React.useRef<HTMLIFrameElement>(null);

  React.useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const d = e.data as { type: string; level?: string; text?: string; ms?: number; stopped?: boolean };
      if (d.type === "ready") setReady(true);
      if (d.type === "log") setLines((l) => (l.length > 2000 ? l : [...l, { level: d.level!, text: String(d.text).slice(0, 20000) }]));
      if (d.type === "done") {
        setRunning(false);
        setInfo(d.stopped ? "Stopped" : d.ms != null ? `Finished in ${d.ms.toFixed(1)} ms` : "Finished");
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const run = () => {
    setLines([]);
    setInfo("");
    setRunning(true);
    frame.current?.contentWindow?.postMessage({ type: "run", code, timeout: 10000 }, "*");
  };

  return (
    <div className="space-y-4">
      <Alert title="Isolated sandbox">Code runs in a Web Worker inside a sandboxed frame with its own opaque origin: it cannot read this site&apos;s storage or cookies, and it&apos;s stopped after 10 seconds. There is no DOM (document/window) in the worker.</Alert>
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="flex flex-col rounded-lg border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
            <span className="text-[13px] font-semibold">JavaScript</span>
            <div className="flex gap-1">
              {running ? <Button size="sm" variant="danger" onClick={() => frame.current?.contentWindow?.postMessage({ type: "stop" }, "*")}><Square /> Stop</Button>
                : <Button size="sm" variant="primary" onClick={run} disabled={!ready}><Play /> Run <span className="hidden text-xs opacity-70 sm:inline">Ctrl+↵</span></Button>}
            </div>
          </div>
          <Textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                if (!running) run();
              }
              if (e.key === "Tab") {
                e.preventDefault();
                const t = e.currentTarget;
                const s = t.selectionStart;
                setCode(code.slice(0, s) + "  " + code.slice(t.selectionEnd));
                requestAnimationFrame(() => t.setSelectionRange(s + 2, s + 2));
              }
            }}
            rows={20}
            aria-label="Code"
            className="flex-1 rounded-none rounded-b-lg border-0"
          />
        </div>
        <div className="flex flex-col rounded-lg border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
            <span className="text-[13px] font-semibold">Console <span className="font-normal text-fg-muted">{info}</span></span>
            <Button size="sm" variant="ghost" onClick={() => setLines([])}><Trash2 /> Clear</Button>
          </div>
          <div className="min-h-[300px] flex-1 overflow-auto bg-surface-2/50 p-2 font-mono text-[12.5px]" aria-live="polite">
            {lines.length === 0 && <p className="p-2 text-fg-subtle">{running ? "Running…" : "Output appears here."}</p>}
            {lines.map((l, i) => (
              <pre key={i} className={cn("whitespace-pre-wrap break-words border-b border-border/50 px-2 py-1", l.level === "error" && "bg-danger-soft text-danger", l.level === "warn" && "bg-warning-soft")}>{l.text}</pre>
            ))}
          </div>
        </div>
      </div>
      <iframe ref={frame} title="JavaScript sandbox" sandbox="allow-scripts" srcDoc={HARNESS} className="hidden" />
    </div>
  );
}
