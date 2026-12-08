"use client";
import * as React from "react";
import { charFrequency, splitWords, wordFrequency } from "@/lib/processors/text/basic";
import { TextInputPane } from "@/components/tools/text-pane";
import { Checkbox, Field, NumberInput, Segmented } from "@/components/ui/field";
import { DownloadButton } from "@/components/tools/common";
import { toCsv } from "@/lib/processors/data/csv";
import { cfg, type EngineProps } from "./types";

const SAMPLE = `Privacy-first tools process files locally. Local processing means files stay on your device. Tools that process files locally are faster for small files and private for every file.`;

export default function WordFrequencyEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "words") as "words" | "density" | "chars";
  const [text, setText] = React.useState("");
  const [stop, setStop] = React.useState(mode !== "chars");
  const [n, setN] = React.useState<"1" | "2" | "3">("1");
  const [min, setMin] = React.useState<number | "">(mode === "density" ? 3 : 1);
  const [ignoreCase, setIgnoreCase] = React.useState(true);
  const [letters, setLetters] = React.useState(false);

  const total = React.useMemo(() => splitWords(text).length, [text]);
  const rows = React.useMemo(() => {
    if (!text) return [];
    if (mode === "chars") return charFrequency(text, { ignoreCase, lettersOnly: letters });
    return wordFrequency(text, { stopWords: stop, minLength: Number(min) || 1, n: Number(n) });
  }, [text, mode, stop, n, min, ignoreCase, letters]);
  const denom = mode === "chars" ? rows.reduce((a, r) => a + r.count, 0) : Math.max(1, total - Number(n) + 1);
  const max = rows[0]?.count ?? 1;

  return (
    <div className="space-y-4">
      <TextInputPane label="Text" value={text} onChange={setText} sample={SAMPLE} mono={false} rows={10} />
      <div className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-surface px-4 py-3">
        {mode !== "chars" ? (
          <>
            {mode === "density" && (
              <Segmented label="Phrase length" value={n} onChange={setN} options={[{ value: "1", label: "1 word" }, { value: "2", label: "2 words" }, { value: "3", label: "3 words" }]} />
            )}
            <Checkbox label="Ignore common words (the, and, of…)" checked={stop} onChange={setStop} />
            <Field label="Min. word length" className="w-32"><NumberInput value={min} min={1} max={20} onChange={setMin} /></Field>
          </>
        ) : (
          <>
            <Checkbox label="Ignore case" checked={ignoreCase} onChange={setIgnoreCase} />
            <Checkbox label="Letters only" checked={letters} onChange={setLetters} />
          </>
        )}
        <DownloadButton
          className="ml-auto"
          variant="outline"
          size="sm"
          disabled={!rows.length}
          filename={`${tool.slug}.csv`}
          mime="text/csv"
          text={toCsv({ headers: [mode === "chars" ? "character" : "term", "count", "percent"], rows: rows.map((r) => [r.term, String(r.count), ((r.count / denom) * 100).toFixed(2)]) })}
          label="Export CSV"
        />
      </div>
      {rows.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <div className="flex justify-between border-b border-border px-4 py-2 text-xs text-fg-muted">
            <span>{rows.length.toLocaleString()} distinct {mode === "chars" ? "characters" : mode === "density" && n !== "1" ? "phrases" : "words"}</span>
            <span>{mode === "chars" ? `${denom.toLocaleString()} characters` : `${total.toLocaleString()} words total`}</span>
          </div>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-fg-muted">
              <tr><th className="px-4 py-2 font-medium">{mode === "chars" ? "Character" : "Term"}</th><th className="px-4 py-2 text-right font-medium">Count</th><th className="px-4 py-2 text-right font-medium">{mode === "density" ? "Density" : "Share"}</th><th className="hidden w-1/3 px-4 py-2 sm:table-cell" /></tr>
            </thead>
            <tbody>
              {rows.slice(0, 200).map((r) => (
                <tr key={r.term} className="border-t border-border/60">
                  <td className="px-4 py-1.5 font-mono">{mode === "chars" ? (r.term === " " ? "␠" : r.term) : r.term}</td>
                  <td className="px-4 py-1.5 text-right tabular-nums">{r.count}</td>
                  <td className="px-4 py-1.5 text-right tabular-nums text-fg-muted">{((r.count / denom) * 100).toFixed(2)}%</td>
                  <td className="hidden px-4 py-1.5 sm:table-cell"><div className="h-1.5 rounded bg-accent/70" style={{ width: `${(r.count / max) * 100}%` }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 200 && <p className="border-t border-border px-4 py-2 text-xs text-fg-muted">Showing the top 200. Export CSV for the full list.</p>}
        </div>
      )}
    </div>
  );
}
