"use client";
import * as React from "react";
import { parseCurl, toFetch, toPython } from "@/lib/processors/code/curl";
import { TextInputPane } from "@/components/tools/text-pane";
import { Alert } from "@/components/ui/feedback";
import { KeyValue } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/field";
import { CopyButton } from "@/components/tools/common";
import type { EngineProps } from "./types";

const SAMPLE = `curl -X POST 'https://api.example.com/v1/orders?notify=true' \\
  -H 'Content-Type: application/json' \\
  -H 'Authorization: Bearer YOUR_TOKEN' \\
  --data-raw '{"item":"masala chai","qty":2}'`;

export default function CurlParserEngine(_: EngineProps) {
  const [cmd, setCmd] = React.useState("");
  const [lang, setLang] = React.useState<"fetch" | "python" | "json">("fetch");
  const res = React.useMemo(() => {
    if (!cmd.trim()) return null;
    try {
      return { ok: true as const, r: parseCurl(cmd) };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  }, [cmd]);
  const code = res?.ok ? (lang === "fetch" ? toFetch(res.r) : lang === "python" ? toPython(res.r) : JSON.stringify(res.r, null, 2)) : "";
  return (
    <div className="space-y-4">
      <TextInputPane label="cURL command" value={cmd} onChange={setCmd} sample={SAMPLE} rows={7} />
      {res && !res.ok && <Alert tone="danger">{res.error}</Alert>}
      {res?.ok && (
        <>
          {res.r.warnings.length > 0 && <Alert tone="warning" title="Notes">{res.r.warnings.join(" ")}</Alert>}
          <KeyValue rows={[["Method", res.r.method], ["URL", res.r.url], ...res.r.headers.map(([k, v]): [string, string] => [k, v]), ...(res.r.body !== undefined ? [["Body", res.r.body] as [string, string]] : []), ...(res.r.form ?? []).map(([k, v]): [string, string] => [`Form: ${k}`, v])]} />
          <div className="rounded-lg border border-border bg-surface">
            <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
              <Segmented size="sm" value={lang} onChange={setLang} label="Output" options={[{ value: "fetch", label: "JavaScript fetch" }, { value: "python", label: "Python requests" }, { value: "json", label: "JSON" }]} />
              <CopyButton text={code} variant="ghost" />
            </div>
            <pre className="overflow-x-auto p-3 font-mono text-[12.5px]">{code}</pre>
          </div>
        </>
      )}
    </div>
  );
}
