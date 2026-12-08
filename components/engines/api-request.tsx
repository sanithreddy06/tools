"use client";
import * as React from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Segmented } from "@/components/ui/field";
import { Alert, Badge } from "@/components/ui/feedback";
import { CopyButton, JobStatus } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { formatBytes } from "@/lib/files/format";
import type { EngineProps } from "./types";

interface Resp { status: number; statusText: string; ms: number; headers: [string, string][]; body: string; size: number; type: string; url: string; redirected: boolean }

export default function ApiRequestEngine(_: EngineProps) {
  const [method, setMethod] = React.useState("GET");
  const [url, setUrl] = React.useState("https://httpbin.org/get?hello=world");
  const [headers, setHeaders] = React.useState<[string, string][]>([["Accept", "application/json"]]);
  const [body, setBody] = React.useState("");
  const [tab, setTab] = React.useState<"body" | "headers">("body");
  const job = useJob<Resp>();

  const send = () =>
    job.run(async ({ signal }) => {
      let u: URL;
      try {
        u = new URL(url);
      } catch {
        throw new Error("Enter a full URL starting with https:// or http://");
      }
      if (!["http:", "https:"].includes(u.protocol)) throw new Error("Only http and https URLs are allowed.");
      const t0 = performance.now();
      let res: Response;
      try {
        res = await fetch(u, {
          method,
          headers: headers.filter(([k]) => k.trim()),
          body: ["GET", "HEAD"].includes(method) ? undefined : body,
          signal,
          credentials: "omit",
          redirect: "follow",
          referrerPolicy: "no-referrer",
          cache: "no-store",
        });
      } catch (e) {
        if ((e as Error).name === "AbortError") throw e;
        throw new Error("The request failed before a response arrived. The most common cause is CORS: the API does not allow requests from other websites. Other causes: the server is unreachable, the certificate is invalid, or the page blocks mixed http content.");
      }
      const buf = await res.arrayBuffer();
      const type = res.headers.get("content-type") ?? "";
      let text = new TextDecoder().decode(buf.slice(0, 2 * 1024 * 1024));
      if (/json/.test(type)) {
        try {
          text = JSON.stringify(JSON.parse(text), null, 2);
        } catch {}
      }
      return { status: res.status, statusText: res.statusText, ms: performance.now() - t0, headers: [...res.headers.entries()], body: text, size: buf.byteLength, type, url: res.url, redirected: res.redirected };
    });

  const r = job.state.status === "done" ? job.state.result : null;
  return (
    <div className="space-y-4">
      <Alert title="Direct from your browser">Requests go straight from this page to the API. No proxy is used, so the API must allow cross-origin requests (CORS), and cookies are never sent. Only response headers the server exposes are visible.</Alert>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value={method} onChange={(e) => setMethod(e.target.value)} className="sm:w-32" aria-label="Method">
          {["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].map((m) => <option key={m}>{m}</option>)}
        </Select>
        <Input value={url} onChange={(e) => setUrl(e.target.value)} className="flex-1 font-mono" aria-label="URL" onKeyDown={(e) => e.key === "Enter" && send()} />
        {job.running ? <Button variant="outline" onClick={job.cancel}>Cancel</Button> : <Button variant="primary" onClick={send}><Send /> Send</Button>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between"><h3 className="text-[13px] font-semibold">Headers</h3><Button size="sm" variant="outline" onClick={() => setHeaders([...headers, ["", ""]])}><Plus /> Add</Button></div>
          {headers.map(([k, v], i) => (
            <div key={i} className="flex gap-2">
              <Input value={k} placeholder="Name" onChange={(e) => setHeaders(headers.map((h, j) => (j === i ? [e.target.value, h[1]] : h)))} className="font-mono" aria-label="Header name" />
              <Input value={v} placeholder="Value" onChange={(e) => setHeaders(headers.map((h, j) => (j === i ? [h[0], e.target.value] : h)))} className="font-mono" aria-label="Header value" />
              <Button size="icon" variant="ghost" onClick={() => setHeaders(headers.filter((_, j) => j !== i))} aria-label="Remove header"><Trash2 /></Button>
            </div>
          ))}
        </div>
        <Field label="Request body" hint={["GET", "HEAD"].includes(method) ? "GET and HEAD requests have no body." : undefined}>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={7} disabled={["GET", "HEAD"].includes(method)} placeholder='{"key": "value"}' />
        </Field>
      </div>
      <JobStatus state={job.state} onCancel={job.cancel} />
      {r && (
        <div className="rounded-lg border border-border bg-surface">
          <div className="flex flex-wrap items-center gap-3 border-b border-border px-3 py-2 text-sm">
            <Badge tone={r.status < 300 ? "success" : r.status < 400 ? "accent" : "danger"} className="text-xs">{r.status} {r.statusText}</Badge>
            <span className="text-fg-muted">{r.ms.toFixed(0)} ms · {formatBytes(r.size)}</span>
            {r.redirected && <span className="text-xs text-fg-muted">redirected to {r.url}</span>}
            <Segmented size="sm" className="ml-auto" value={tab} onChange={setTab} label="Show" options={[{ value: "body", label: "Body" }, { value: "headers", label: `Headers (${r.headers.length})` }]} />
            <CopyButton text={tab === "body" ? r.body : r.headers.map(([k, v]) => `${k}: ${v}`).join("\n")} variant="ghost" />
          </div>
          <pre className="max-h-[480px] overflow-auto p-3 font-mono text-[12.5px]">{tab === "body" ? r.body || "(empty body)" : r.headers.map(([k, v]) => `${k}: ${v}`).join("\n")}</pre>
        </div>
      )}
    </div>
  );
}
