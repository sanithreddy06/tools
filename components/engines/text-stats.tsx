"use client";
import * as React from "react";
import { textStats, readingMinutes } from "@/lib/processors/text/basic";
import { TextInputPane } from "@/components/tools/text-pane";
import { Stat } from "@/components/ui/panel";
import { Slider } from "@/components/ui/field";
import { useLocalStore } from "@/hooks/use-local-store";
import { cfg, type EngineProps } from "./types";

const fmtMin = (m: number) => {
  if (m <= 0) return "0 sec";
  const s = Math.round(m * 60);
  if (s < 60) return `${s} sec`;
  const h = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h ? `${h} h ${mm} min` : `${mm} min${ss ? ` ${ss} s` : ""}`;
};

const LIMITS = [
  { name: "X / Twitter post", max: 280 },
  { name: "Instagram caption", max: 2200 },
  { name: "LinkedIn post", max: 3000 },
  { name: "SMS (GSM-7, single)", max: 160 },
  { name: "Meta description (approx.)", max: 160 },
  { name: "Title tag (approx.)", max: 60 },
];

export default function TextStatsEngine({ tool }: EngineProps) {
  const focus = cfg(tool, "focus", "words");
  const [text, setText] = useLocalStore<string>(`draft:${tool.id}`, "");
  const [wpm, setWpm] = useLocalStore<number>("pref:wpm", 230);
  const [spm, setSpm] = useLocalStore<number>("pref:speakwpm", 140);
  const s = React.useMemo(() => textStats(text), [text]);
  const n = (x: number) => x.toLocaleString("en-IN");

  const primary: Record<string, [string, string][]> = {
    words: [["Words", n(s.words)], ["Characters", n(s.characters)], ["Sentences", n(s.sentences)], ["Paragraphs", n(s.paragraphs)]],
    characters: [["Characters", n(s.characters)], ["Without spaces", n(s.charactersNoSpaces)], ["Graphemes (visible)", n(s.graphemes)], ["UTF-8 bytes", n(s.bytes)]],
    sentences: [["Sentences", n(s.sentences)], ["Words per sentence", s.avgSentenceWords.toFixed(1)], ["Words", n(s.words)], ["Paragraphs", n(s.paragraphs)]],
    paragraphs: [["Paragraphs", n(s.paragraphs)], ["Words per paragraph", s.paragraphs ? (s.words / s.paragraphs).toFixed(1) : "0"], ["Sentences", n(s.sentences)], ["Words", n(s.words)]],
    lines: [["Lines", n(s.lines)], ["Non-blank lines", n(s.lines - s.blankLines)], ["Blank lines", n(s.blankLines)], ["Characters", n(s.characters)]],
    reading: [["Reading time", fmtMin(readingMinutes(s.words, wpm))], ["Speaking time", fmtMin(readingMinutes(s.words, spm))], ["Words", n(s.words)], ["Sentences", n(s.sentences)]],
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4" aria-live="polite">
        {primary[focus].map(([l, v]) => <Stat key={l} label={l} value={v} />)}
      </div>
      <TextInputPane label="Your text" value={text} onChange={setText} mono={false} rows={14} placeholder="Start typing or paste text. It is saved in this browser only." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface p-4">
          <h3 className="mb-3 text-[13px] font-semibold">All statistics</h3>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
            {[
              ["Words", n(s.words)], ["Unique words", n(s.uniqueWords)], ["Characters", n(s.characters)], ["No spaces", n(s.charactersNoSpaces)],
              ["Sentences", n(s.sentences)], ["Paragraphs", n(s.paragraphs)], ["Lines", n(s.lines)], ["Bytes (UTF-8)", n(s.bytes)],
              ["Avg. word length", s.avgWordLength.toFixed(1)], ["Avg. sentence", `${s.avgSentenceWords.toFixed(1)} words`],
              ["Reading time", fmtMin(readingMinutes(s.words, wpm))], ["Speaking time", fmtMin(readingMinutes(s.words, spm))],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-border/60 py-1">
                <dt className="text-fg-muted">{k}</dt>
                <dd className="font-mono tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          {focus === "characters" ? (
            <>
              <h3 className="text-[13px] font-semibold">Common limits</h3>
              <ul className="space-y-2.5">
                {LIMITS.map((l) => {
                  const pct = Math.min(1, s.graphemes / l.max);
                  const over = s.graphemes > l.max;
                  return (
                    <li key={l.name} className="space-y-1">
                      <div className="flex justify-between text-xs"><span className="text-fg-muted">{l.name}</span><span className={over ? "text-danger" : "text-fg-muted"}>{s.graphemes}/{l.max}</span></div>
                      <div className="h-1 rounded bg-surface-3"><div className={over ? "h-1 rounded bg-danger" : "h-1 rounded bg-accent"} style={{ width: `${pct * 100}%` }} /></div>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <>
              <h3 className="text-[13px] font-semibold">Reading speed</h3>
              <Slider label="Silent reading (words/min)" value={wpm} min={100} max={500} step={10} onChange={setWpm} />
              <Slider label="Speaking aloud (words/min)" value={spm} min={80} max={220} step={5} onChange={setSpm} />
              <p className="text-xs text-fg-muted">Adults typically read 200–260 words per minute and speak 120–160. Your text is saved only in this browser.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
