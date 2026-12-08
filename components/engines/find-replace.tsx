"use client";
import * as React from "react";
import { escapeRe } from "@/lib/processors/text/basic";
import { TextInputPane, TextOutputPane } from "@/components/tools/text-pane";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import type { EngineProps } from "./types";

export function buildRegex(find: string, o: { regex: boolean; caseSensitive: boolean; wholeWord: boolean }): RegExp {
  let src = o.regex ? find : escapeRe(find);
  if (o.wholeWord) src = `(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])`;
  return new RegExp(src, `g${o.caseSensitive ? "" : "i"}u`);
}

export default function FindReplaceEngine(_: EngineProps) {
  const [text, setText] = React.useState("");
  const [find, setFind] = React.useState("");
  const [rep, setRep] = React.useState("");
  const [regex, setRegex] = React.useState(false);
  const [cs, setCs] = React.useState(false);
  const [ww, setWw] = React.useState(false);

  const { output, count, error } = React.useMemo(() => {
    if (!find) return { output: text, count: 0, error: null as string | null };
    try {
      const re = buildRegex(find, { regex, caseSensitive: cs, wholeWord: ww });
      if (text.length > 2_000_000 && regex) return { output: text, count: 0, error: "Text is very large; regex replace is disabled above 2 MB to keep the page responsive." };
      let c = 0;
      const out = text.replace(re, (...args) => {
        c++;
        if (!regex) return rep;
        // Support $1, $&, $<name> in regex mode.
        const m = args[0] as string;
        const groups = args.slice(1, -2) as string[];
        const named = typeof args[args.length - 1] === "object" ? (args[args.length - 1] as Record<string, string>) : {};
        return rep.replace(/\$(\$|&|\d{1,2}|<([^>]+)>)/g, (_, t: string, name?: string) => (t === "$" ? "$" : t === "&" ? m : name ? named?.[name] ?? "" : groups[Number(t) - 1] ?? ""));
      });
      return { output: out, count: c, error: null };
    } catch (e) {
      return { output: text, count: 0, error: (e as Error).message };
    }
  }, [text, find, rep, regex, cs, ww]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2">
        <Field label="Find"><Input value={find} onChange={(e) => setFind(e.target.value)} placeholder={regex ? "Regular expression, e.g. (\\d+)-(\\d+)" : "Text to find"} className="font-mono" /></Field>
        <Field label="Replace with" hint={regex ? "Use $1, $2 or $<name> for groups, $& for the whole match." : undefined}><Input value={rep} onChange={(e) => setRep(e.target.value)} className="font-mono" /></Field>
        <div className="flex flex-wrap gap-4 sm:col-span-2">
          <Checkbox label="Match case" checked={cs} onChange={setCs} />
          <Checkbox label="Whole words" checked={ww} onChange={setWw} />
          <Checkbox label="Regular expression" checked={regex} onChange={setRegex} />
          <span className="ml-auto text-sm text-fg-muted" aria-live="polite">{find ? `${count} replacement${count === 1 ? "" : "s"}` : ""}</span>
        </div>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-4 xl:grid-cols-2">
        <TextInputPane label="Text" value={text} onChange={setText} sample={"The colour of the sky is blue. Colour theory says the colour blue is calm.\nOrder 12-34 and 56-78 shipped."} mono={false} />
        <TextOutputPane label="Result" value={output} filename="replaced.txt" mono={false} />
      </div>
    </div>
  );
}
