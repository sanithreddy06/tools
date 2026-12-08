"use client";
import * as React from "react";
import { diffArrays, diffChars, diffLines, diffWordsWithSpace, type Change } from "diff";
import { TextInputPane } from "@/components/tools/text-pane";
import { Checkbox, Segmented } from "@/components/ui/field";
import { Stat } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { EngineProps } from "./types";

const A = `Saisanith Tools runs in your browser.\nFiles are processed locally.\nThere are no accounts.\nIt is free.`;
const B = `Saisanith Tools runs entirely in your browser.\nFiles are processed locally.\nIt is free and open source.\nThere are no ads.`;

export default function TextDiffEngine(_: EngineProps) {
  const [a, setA] = React.useState("");
  const [b, setB] = React.useState("");
  const [mode, setMode] = React.useState<"lines" | "words" | "chars">("lines");
  const [view, setView] = React.useState<"split" | "unified">("split");
  const [ignoreWs, setIgnoreWs] = React.useState(false);
  const [ignoreCase, setIgnoreCase] = React.useState(false);

  const changes: Change[] = React.useMemo(() => {
    if (!a && !b) return [];
    if (a.length + b.length > 4_000_000 && mode === "chars") return diffLines(a, b);
    if (mode === "lines" && ignoreCase) {
      const norm = (x: string) => (ignoreWs ? x.trim() : x).toLowerCase();
      return diffArrays(a.split("\n"), b.split("\n"), { comparator: (x, y) => norm(x) === norm(y) }).map(
        (c) => ({ ...c, value: c.value.join("\n") + "\n", count: c.value.length }) as Change,
      );
    }
    if (mode === "lines") return diffLines(a, b, { ignoreWhitespace: ignoreWs });
    if (mode === "words") return diffWordsWithSpace(a, b, { ignoreCase });
    return diffChars(a, b, { ignoreCase });
  }, [a, b, mode, ignoreWs, ignoreCase]);

  const added = changes.filter((c) => c.added).reduce((s, c) => s + (mode === "lines" ? c.count ?? 0 : c.value.length), 0);
  const removed = changes.filter((c) => c.removed).reduce((s, c) => s + (mode === "lines" ? c.count ?? 0 : c.value.length), 0);
  const unit = mode === "lines" ? "lines" : "characters";

  // Build side-by-side rows for line mode.
  const rows = React.useMemo(() => {
    if (mode !== "lines") return [];
    const out: { l?: string; r?: string; ln?: number; rn?: number; type: "same" | "del" | "add" | "mod" }[] = [];
    let ln = 1, rn = 1;
    for (let i = 0; i < changes.length; i++) {
      const c = changes[i];
      const lines = c.value.replace(/\n$/, "").split("\n");
      if (!c.added && !c.removed) lines.forEach((t) => out.push({ l: t, r: t, ln: ln++, rn: rn++, type: "same" }));
      else if (c.removed && changes[i + 1]?.added) {
        const next = changes[i + 1].value.replace(/\n$/, "").split("\n");
        const n = Math.max(lines.length, next.length);
        for (let k = 0; k < n; k++) out.push({ l: lines[k], r: next[k], ln: lines[k] != null ? ln++ : undefined, rn: next[k] != null ? rn++ : undefined, type: "mod" });
        i++;
      } else if (c.removed) lines.forEach((t) => out.push({ l: t, ln: ln++, type: "del" }));
      else lines.forEach((t) => out.push({ r: t, rn: rn++, type: "add" }));
    }
    return out;
  }, [changes, mode]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <TextInputPane label="Original" value={a} onChange={setA} sample={A} rows={10} />
        <TextInputPane label="Changed" value={b} onChange={setB} sample={B} rows={10} />
      </div>
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-surface px-4 py-3">
        <Segmented value={mode} onChange={setMode} label="Compare by" options={[{ value: "lines", label: "Lines" }, { value: "words", label: "Words" }, { value: "chars", label: "Characters" }]} />
        {mode === "lines" && <Segmented value={view} onChange={setView} label="View" options={[{ value: "split", label: "Side by side" }, { value: "unified", label: "Unified" }]} />}
        {mode === "lines" && <Checkbox label="Ignore whitespace" checked={ignoreWs} onChange={setIgnoreWs} />}
        <Checkbox label="Ignore case" checked={ignoreCase} onChange={setIgnoreCase} />
      </div>
      {(a || b) && (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            <Stat label={`Added ${unit}`} value={<span className="text-success">+{added}</span>} />
            <Stat label={`Removed ${unit}`} value={<span className="text-danger">−{removed}</span>} />
            <Stat label="Identical" value={a === b ? "Yes" : "No"} />
          </div>
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            {mode === "lines" && view === "split" ? (
              <div className="overflow-x-auto">
                <table className="w-full table-fixed font-mono text-[12.5px]">
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i}>
                        <td className="w-10 select-none border-r border-border px-2 text-right align-top text-fg-subtle">{r.ln ?? ""}</td>
                        <td className={cn("whitespace-pre-wrap break-all px-2 py-0.5 align-top", (r.type === "del" || r.type === "mod") && r.l != null && "bg-danger-soft")}>{r.l ?? ""}</td>
                        <td className="w-10 select-none border-x border-border px-2 text-right align-top text-fg-subtle">{r.rn ?? ""}</td>
                        <td className={cn("whitespace-pre-wrap break-all px-2 py-0.5 align-top", (r.type === "add" || r.type === "mod") && r.r != null && "bg-success-soft")}>{r.r ?? ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : mode === "lines" ? (
              <pre className="overflow-x-auto p-0 font-mono text-[12.5px]">
                {changes.flatMap((c, i) =>
                  c.value.replace(/\n$/, "").split("\n").map((l, j) => (
                    <div key={`${i}-${j}`} className={cn("px-3 py-0.5", c.added && "bg-success-soft", c.removed && "bg-danger-soft")}>
                      <span className="mr-3 select-none text-fg-subtle">{c.added ? "+" : c.removed ? "−" : " "}</span>{l}
                    </div>
                  )),
                )}
              </pre>
            ) : (
              <p className="whitespace-pre-wrap break-words p-4 font-mono text-[13px] leading-relaxed">
                {changes.map((c, i) => (
                  <span key={i} className={cn(c.added && "bg-success-soft text-success", c.removed && "bg-danger-soft text-danger line-through")}>{c.value}</span>
                ))}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
