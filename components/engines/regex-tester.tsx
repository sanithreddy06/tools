"use client";
import * as React from "react";
import Link from "next/link";
import { runRegex } from "@/lib/workers/run-regex";
import type { RegexMatch } from "@/lib/workers/regex.worker";
import { useDebounced } from "@/components/tools/text-pane";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { CopyButton } from "@/components/tools/common";
import type { EngineProps } from "./types";

const FLAGS = [
  ["g", "global"], ["i", "ignore case"], ["m", "multiline"], ["s", "dot-all"], ["u", "unicode"], ["y", "sticky"],
] as const;

export default function RegexTesterEngine(_: EngineProps) {
  const [pattern, setPattern] = React.useState("(?<user>[\\w.+-]+)@(?<domain>[\\w-]+\\.[\\w.]+)");
  const [flags, setFlags] = React.useState("gu");
  const [text, setText] = React.useState("Contact asha.rao@example.in or support@saisanith.in.\nInvalid: not-an-email@, @nobody.com");
  const [replace, setReplace] = React.useState("");
  const [useReplace, setUseReplace] = React.useState(false);
  const dp = useDebounced(pattern, 200);
  const dt = useDebounced(text, 200);
  const dr = useDebounced(replace, 200);
  const [res, setRes] = React.useState<{ matches: RegexMatch[]; truncated: boolean; replaced?: string } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [ms, setMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!dp) {
      setRes(null);
      setError(null);
      return;
    }
    const t0 = performance.now();
    const job = runRegex({ pattern: dp, flags, text: dt, replace: useReplace ? dr : undefined, maxMatches: 5000 });
    job.promise.then((r) => {
      setMs(performance.now() - t0);
      if (r.ok) {
        setRes(r);
        setError(null);
      } else {
        setRes(null);
        setError(r.error);
      }
    });
    return () => job.cancel();
  }, [dp, flags, dt, dr, useReplace]);

  const highlighted = React.useMemo(() => {
    if (!res) return dt;
    const out: React.ReactNode[] = [];
    let last = 0;
    res.matches.slice(0, 2000).forEach((m, i) => {
      if (m.index > last) out.push(dt.slice(last, m.index));
      out.push(<mark key={i} className="rounded-sm bg-accent-soft px-0.5 text-accent-soft-fg outline outline-1 outline-accent/40">{dt.slice(m.index, m.end) || "∅"}</mark>);
      last = m.end;
    });
    out.push(dt.slice(last));
    return out;
  }, [res, dt]);

  const toggle = (f: string) => setFlags((x) => (x.includes(f) ? x.replace(f, "") : x + f));

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <Field label="Regular expression">
          <div className="flex items-center rounded-md border border-border-strong bg-surface font-mono text-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-[var(--ring)]">
            <span className="pl-3 text-fg-subtle">/</span>
            <input value={pattern} onChange={(e) => setPattern(e.target.value)} className="h-10 min-w-0 flex-1 bg-transparent px-1 outline-none" aria-label="Pattern" spellCheck={false} />
            <span className="pr-3 text-fg-subtle">/{flags}</span>
          </div>
        </Field>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {FLAGS.map(([f, l]) => <Checkbox key={f} label={<span><code className="font-mono">{f}</code> <span className="text-fg-muted">{l}</span></span>} checked={flags.includes(f)} onChange={() => toggle(f)} />)}
        </div>
      </div>
      {error && <Alert tone="danger" title="Pattern error">{error}</Alert>}
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-2">
          <Field label="Test text"><Textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} /></Field>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium">Matches</span>
            <span className="text-fg-muted" aria-live="polite">{res ? `${res.matches.length}${res.truncated ? "+" : ""} match${res.matches.length === 1 ? "" : "es"}${ms != null ? ` · ${ms.toFixed(0)} ms` : ""}` : ""}</span>
          </div>
          <div className="min-h-[234px] whitespace-pre-wrap break-words rounded-md border border-border bg-surface-2/50 p-3 font-mono text-[13px] leading-relaxed">{highlighted}</div>
        </div>
      </div>
      <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <Checkbox label="Test a replacement" checked={useReplace} onChange={setUseReplace} />
        {useReplace && (
          <>
            <Field label="Replace with" hint="$1, $<name>, $& and $$ are supported."><Input value={replace} onChange={(e) => setReplace(e.target.value)} className="font-mono" placeholder="$<user> at $<domain>" /></Field>
            {res?.replaced !== undefined && (
              <div className="relative rounded-md border border-border bg-surface-2/50 p-3 font-mono text-[13px] whitespace-pre-wrap">
                <div className="absolute right-2 top-2"><CopyButton text={res.replaced} size="icon-sm" variant="ghost" /></div>
                {res.replaced}
              </div>
            )}
          </>
        )}
      </div>
      {res && res.matches.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-[13px]">
            <thead className="bg-surface-2 text-left text-xs text-fg-muted"><tr><th className="px-3 py-2 font-medium">#</th><th className="px-3 py-2 font-medium">Match</th><th className="px-3 py-2 font-medium">Position</th><th className="px-3 py-2 font-medium">Groups</th></tr></thead>
            <tbody>
              {res.matches.slice(0, 200).map((m, i) => (
                <tr key={i} className="border-t border-border/60 align-top">
                  <td className="px-3 py-1.5 text-fg-subtle">{i + 1}</td>
                  <td className="px-3 py-1.5 font-mono">{m.text}</td>
                  <td className="px-3 py-1.5 font-mono text-fg-muted">{m.index}–{m.end}</td>
                  <td className="px-3 py-1.5 font-mono text-fg-muted">
                    {m.named ? Object.entries(m.named).map(([k, v]) => <div key={k}>{k}: {v ?? "—"}</div>) : m.groups.map((g, j) => <div key={j}>${j + 1}: {g ?? "—"}</div>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-fg-muted">JavaScript (ECMAScript) regex syntax. Need a reminder? See the <Link className="underline" href="/tools/regex-reference">regex reference</Link>.</p>
    </div>
  );
}
