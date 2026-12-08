"use client";
import * as React from "react";
import { RefreshCw } from "lucide-react";
import { parseUuid, uuidV4, uuidV7 } from "@/lib/processors/crypto/random";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, NumberInput, Segmented } from "@/components/ui/field";
import { Textarea } from "@/components/ui/field";
import { CopyButton, DownloadButton } from "@/components/tools/common";
import { Alert } from "@/components/ui/feedback";
import type { EngineProps } from "./types";

export default function UuidEngine(_: EngineProps) {
  const [version, setVersion] = React.useState<"4" | "7">("4");
  const [count, setCount] = React.useState<number | "">(10);
  const [upper, setUpper] = React.useState(false);
  const [hyphens, setHyphens] = React.useState(true);
  const [braces, setBraces] = React.useState(false);
  const [list, setList] = React.useState<string[]>([]);
  const [check, setCheck] = React.useState("");

  const generate = React.useCallback(() => {
    const n = Math.min(10000, Math.max(1, Number(count) || 1));
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      let u = version === "4" ? uuidV4() : uuidV7();
      if (!hyphens) u = u.replace(/-/g, "");
      if (upper) u = u.toUpperCase();
      if (braces) u = `{${u}}`;
      out.push(u);
    }
    setList(out);
  }, [count, version, upper, hyphens, braces]);

  React.useEffect(() => generate(), [generate]);
  const parsed = check.trim() ? parseUuid(check) : null;
  const text = list.join("\n");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-surface px-4 py-3">
        <Segmented label="Version" value={version} onChange={setVersion} options={[{ value: "4", label: "v4 random" }, { value: "7", label: "v7 time-ordered" }]} />
        <Field label="How many" className="w-28"><NumberInput value={count} min={1} max={10000} onChange={setCount} /></Field>
        <Checkbox label="Upper case" checked={upper} onChange={setUpper} />
        <Checkbox label="Hyphens" checked={hyphens} onChange={setHyphens} />
        <Checkbox label="Braces" checked={braces} onChange={setBraces} />
        <Button variant="primary" onClick={generate} className="ml-auto"><RefreshCw /> Generate</Button>
      </div>
      <div className="rounded-lg border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
          <span className="text-[13px] font-semibold">{list.length} UUID{list.length === 1 ? "" : "s"}</span>
          <div className="flex gap-1"><CopyButton text={text} variant="ghost" /><DownloadButton text={text} filename={`uuids-v${version}.txt`} size="sm" variant="outline" /></div>
        </div>
        <Textarea readOnly value={text} rows={Math.min(14, Math.max(4, list.length))} className="rounded-none rounded-b-lg border-0" aria-label="Generated UUIDs" />
      </div>
      <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <Field label="Validate a UUID"><Input value={check} onChange={(e) => setCheck(e.target.value)} placeholder="e.g. 0192b4e8-7c3a-7d1e-9a4b-3f2c1d0e9b8a" className="font-mono" /></Field>
        {parsed && (parsed.valid ? (
          <Alert tone="success" title={`Valid UUID${parsed.version ? ` · version ${parsed.version}` : ""}`}>
            Variant: {parsed.variant}{parsed.timestamp ? ` · created ${parsed.timestamp.toISOString()}` : ""}
          </Alert>
        ) : <Alert tone="danger" title="Not a valid UUID">Expected 32 hexadecimal digits, optionally in the 8-4-4-4-12 hyphenated form.</Alert>)}
      </div>
    </div>
  );
}
