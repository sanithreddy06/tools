"use client";
import * as React from "react";
import { HASH_ALGOS, hashText, hmac } from "@/lib/processors/crypto/hash";
import { TextInputPane, useDebounced } from "@/components/tools/text-pane";
import { Checkbox, Field, Input, Segmented } from "@/components/ui/field";
import { CopyButton } from "@/components/tools/common";
import Link from "next/link";
import type { EngineProps } from "./types";

export default function HashTextEngine(_: EngineProps) {
  const [text, setText] = React.useState("");
  const [useHmac, setUseHmac] = React.useState(false);
  const [key, setKey] = React.useState("");
  const [enc, setEnc] = React.useState<"hex" | "base64">("hex");
  const [upper, setUpper] = React.useState(false);
  const d = useDebounced(text, 120);
  const [out, setOut] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    let alive = true;
    Promise.all(HASH_ALGOS.map(async (a) => [a, useHmac ? await hmac(a, key, d, enc) : await hashText(a, d, enc)] as const)).then((r) => alive && setOut(Object.fromEntries(r)));
    return () => {
      alive = false;
    };
  }, [d, useHmac, key, enc]);

  return (
    <div className="space-y-4">
      <TextInputPane label="Text" value={text} onChange={setText} sample="The quick brown fox jumps over the lazy dog" rows={6} />
      <div className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-surface px-4 py-3">
        <Segmented label="Encoding" value={enc} onChange={setEnc} options={[{ value: "hex", label: "Hex" }, { value: "base64", label: "Base64" }]} />
        {enc === "hex" && <Checkbox label="Upper case" checked={upper} onChange={setUpper} />}
        <Checkbox label="HMAC with a key" checked={useHmac} onChange={setUseHmac} />
        {useHmac && <Field label="Secret key" className="min-w-60 flex-1"><Input value={key} onChange={(e) => setKey(e.target.value)} className="font-mono" /></Field>}
      </div>
      <div className="divide-y divide-border rounded-lg border border-border bg-surface">
        {HASH_ALGOS.map((a) => {
          const v = enc === "hex" && upper ? (out[a] ?? "").toUpperCase() : out[a] ?? "";
          return (
            <div key={a} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-20 shrink-0 text-[13px] font-medium">{useHmac ? `HMAC-${a}` : a}</span>
              <code className="min-w-0 flex-1 break-all font-mono text-[12.5px] text-fg-muted">{v}</code>
              <CopyButton text={v} size="icon-sm" variant="ghost" label={`Copy ${a}`} />
            </div>
          );
        })}
      </div>
      <p className="text-xs text-fg-muted">Text is encoded as UTF-8 before hashing. To hash a file, use the <Link className="underline" href="/tools/file-hash">File hash checker</Link>.</p>
    </div>
  );
}
