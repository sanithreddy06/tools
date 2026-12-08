"use client";
import * as React from "react";
import { summarize } from "@/lib/processors/text/basic";
import { TextInputPane } from "@/components/tools/text-pane";
import { Slider } from "@/components/ui/field";
import { CopyButton } from "@/components/tools/common";
import type { EngineProps } from "./types";

const SAMPLE = `India's digital public infrastructure has grown rapidly over the past decade. The Unified Payments Interface now handles billions of transactions every month. Small merchants accept payments with a printed QR code instead of a card terminal. Aadhaar-based identity checks made it easier to open bank accounts remotely. Critics point out that digital systems can exclude people without reliable internet access. Offline payment options and assisted service centres are being expanded in response. Many other countries are studying the model for their own payment systems. The long-term success will depend on privacy safeguards and continued public trust.`;

export default function SummarizerEngine(_: EngineProps) {
  const [text, setText] = React.useState("");
  const [count, setCount] = React.useState(3);
  const r = React.useMemo(() => summarize(text, count), [text, count]);
  const max = Math.max(...r.scored.map((s) => s.score), 0.0001);
  const chosen = new Set(r.summary);
  return (
    <div className="space-y-4">
      <TextInputPane label="Text to summarise" value={text} onChange={setText} sample={SAMPLE} mono={false} rows={10} />
      <div className="rounded-lg border border-border bg-surface p-4">
        <Slider label="Sentences in summary" value={count} min={1} max={Math.max(3, Math.min(15, r.scored.length))} onChange={setCount} />
      </div>
      {text.trim() && (
        <>
          <div className="space-y-2 rounded-lg border border-border bg-surface p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold">Summary ({r.summary.length} of {r.scored.length} sentences)</h3>
              <CopyButton text={r.summary.join(" ")} />
            </div>
            <p className="text-[15px] leading-relaxed">{r.summary.join(" ")}</p>
          </div>
          <details className="rounded-lg border border-border bg-surface p-4">
            <summary className="cursor-pointer text-[13px] font-semibold">Why these sentences? (scores)</summary>
            <p className="mt-2 text-xs text-fg-muted">Each sentence scores the sum of its content words&apos; frequencies across the whole text, normalised for length, plus a small bonus for appearing early.</p>
            <ol className="mt-3 space-y-1.5">
              {r.scored.map((s) => (
                <li key={s.index} className="grid grid-cols-[60px_1fr] items-start gap-3 text-sm">
                  <span className="mt-1.5 h-1.5 rounded bg-accent" style={{ width: `${(s.score / max) * 60}px`, opacity: chosen.has(s.sentence) ? 1 : 0.35 }} />
                  <span className={chosen.has(s.sentence) ? "" : "text-fg-muted"}>{s.sentence}</span>
                </li>
              ))}
            </ol>
          </details>
        </>
      )}
    </div>
  );
}
