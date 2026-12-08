"use client";
import * as React from "react";
import Link from "next/link";
import { caesar, rot13 } from "@/lib/processors/text/encoding";
import { TextInputPane, TextOutputPane } from "@/components/tools/text-pane";
import { Segmented, Slider } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { cfg, type EngineProps } from "./types";

export default function CipherEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "rot13");
  const [text, setText] = React.useState("");
  const [shift, setShift] = React.useState(3);
  const [dir, setDir] = React.useState<"enc" | "dec">("enc");
  const out = mode === "rot13" ? rot13(text) : caesar(text, dir === "enc" ? shift : -shift);
  return (
    <div className="space-y-4">
      <Alert tone="warning" title="Not encryption">
        {mode === "rot13" ? "ROT13" : "A Caesar cipher"} hides text from a casual glance only. For real secrecy use{" "}
        <Link href="/tools/text-encryption">Text encryption</Link>, which uses AES-256-GCM.
      </Alert>
      {mode === "caesar" && (
        <div className="flex flex-wrap items-end gap-6 rounded-lg border border-border bg-surface px-4 py-3">
          <Segmented value={dir} onChange={setDir} label="Direction" options={[{ value: "enc", label: "Encode" }, { value: "dec", label: "Decode" }]} />
          <Slider label="Shift" value={shift} min={1} max={25} onChange={setShift} className="w-64" />
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <TextInputPane label="Text" value={text} onChange={setText} sample={mode === "rot13" ? "Why did the chicken cross the road? Gb trg gb gur bgure fvqr!" : "Meet me at the old fort at noon"} mono={false} />
        <TextOutputPane label="Result" value={out} filename={`${mode}.txt`} mono={false} />
      </div>
      {mode === "caesar" && text.trim() && (
        <details className="rounded-lg border border-border bg-surface p-4">
          <summary className="cursor-pointer text-[13px] font-semibold">Try all 25 shifts (brute force)</summary>
          <ol className="mt-3 space-y-1 font-mono text-[13px]">
            {Array.from({ length: 25 }, (_, i) => i + 1).map((k) => (
              <li key={k} className="truncate"><span className="inline-block w-10 text-fg-subtle">{k}</span>{caesar(text.slice(0, 120), -k)}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
