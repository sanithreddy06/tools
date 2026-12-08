"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { KeyValue } from "@/components/ui/panel";
import { CopyButton } from "@/components/tools/common";
import type { EngineProps } from "./types";

export default function UrlParserEngine(_: EngineProps) {
  const [raw, setRaw] = React.useState("https://user:pass@tools.saisanith.in:8443/tools/merge-pdf?utm_source=newsletter&ref=home&tags=a&tags=b#how-to");
  let url: URL | null = null;
  let error: string | null = null;
  try {
    url = raw.trim() ? new URL(raw.trim()) : null;
  } catch {
    error = "Not a valid absolute URL. Include the scheme, for example https://";
  }
  const params = url ? [...url.searchParams.entries()] : [];
  const setParams = (p: [string, string][]) => {
    if (!url) return;
    const u = new URL(url.href);
    u.search = new URLSearchParams(p).toString();
    setRaw(u.href);
  };
  const isSafe = url && ["http:", "https:"].includes(url.protocol);

  return (
    <div className="space-y-4">
      <Field label="URL"><Input value={raw} onChange={(e) => setRaw(e.target.value)} className="h-11 font-mono" spellCheck={false} /></Field>
      {error && <Alert tone="danger">{error}</Alert>}
      {url && (
        <>
          {!isSafe && <Alert tone="warning">Scheme “{url.protocol}” is not http(s). Be careful with javascript:, data: and file: URLs from untrusted sources.</Alert>}
          <KeyValue rows={[
            ["Protocol", url.protocol], ["Username", url.username || "—"], ["Password", url.password ? "•".repeat(url.password.length) : "—"],
            ["Host name", url.hostname], ["Port", url.port || `(default${url.protocol === "https:" ? " 443" : url.protocol === "http:" ? " 80" : ""})`],
            ["Origin", url.origin], ["Path", decodeURIComponent(url.pathname)], ["Path segments", url.pathname.split("/").filter(Boolean).join(" › ") || "—"],
            ["Query string", url.search || "—"], ["Fragment", url.hash || "—"],
          ]} />
          <div className="space-y-2 rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center justify-between"><h3 className="text-[13px] font-semibold">Query parameters ({params.length})</h3>
              <Button size="sm" variant="outline" onClick={() => setParams([...params, ["key", "value"]])}><Plus /> Add</Button></div>
            {params.map(([k, v], i) => (
              <div key={i} className="flex gap-2">
                <Input value={k} onChange={(e) => setParams(params.map((p, j) => (j === i ? [e.target.value, p[1]] : p)))} className="font-mono" aria-label="Parameter name" />
                <Input value={v} onChange={(e) => setParams(params.map((p, j) => (j === i ? [p[0], e.target.value] : p)))} className="font-mono" aria-label="Parameter value" />
                <Button size="icon" variant="ghost" onClick={() => setParams(params.filter((_, j) => j !== i))} aria-label="Remove parameter"><Trash2 /></Button>
              </div>
            ))}
            <div className="flex items-center gap-2 pt-2"><code className="min-w-0 flex-1 break-all text-xs text-fg-muted">{url.href}</code><CopyButton text={url.href} /></div>
          </div>
        </>
      )}
    </div>
  );
}
