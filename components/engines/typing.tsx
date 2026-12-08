"use client";
import * as React from "react";
import { useDerivedState } from "@/hooks/use-derived-state";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/field";
import { Stat } from "@/components/ui/panel";
import { useLocalStore } from "@/hooks/use-local-store";
import { DRILLS, randomWords, scoreTyping } from "@/lib/processors/productivity/typing";
import { cn } from "@/lib/utils/cn";
import { cfg, type EngineProps } from "./types";

interface Result { at: number; wpm: number; accuracy: number; secs: number }

export default function TypingEngine({ tool }: EngineProps) {
  const practice = cfg(tool, "mode", "test") === "practice";
  const [secs, setSecs] = React.useState<"30" | "60" | "120">("60");
  const [drill, setDrill] = React.useState<string>("Home row");
  const makeTarget = React.useCallback(() => (practice ? (drill === "Common words" ? randomWords(30) : DRILLS[drill].join(" ")) : randomWords(220)), [practice, drill]);
  // Each round is a fresh object; changing the test length or drill, or pressing Restart, starts a new one.
  const [nonce, setNonce] = React.useState(0);
  const round = React.useMemo(() => ({ target: makeTarget(), secs, nonce }), [makeTarget, secs, nonce]);
  const target = round.target;
  const [typed, setTyped] = useDerivedState(round, () => "");
  const [start, setStart] = useDerivedState(round, () => null as number | null);
  const [now, setNow] = React.useState(0);
  const [done, setDone] = useDerivedState(round, () => false);
  const [history, setHistory] = useLocalStore<Result[]>("typing-history", []);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const limit = practice ? Infinity : Number(secs) * 1000;
  const reset = () => { setNonce((x) => x + 1); setTimeout(() => inputRef.current?.focus(), 0); };
  React.useEffect(() => {
    if (start === null || done) return;
    const id = setInterval(() => {
      const t = Date.now(); setNow(t);
      if (t - start >= limit) setDone(true);
    }, 200);
    return () => clearInterval(id);
  }, [start, done, limit, setDone]);
  const elapsed = start === null ? 0 : Math.min(limit, Math.max(0, now - start));
  const score = scoreTyping(target, typed, elapsed || 1);
  React.useEffect(() => {
    if (done && start !== null && !practice && typed.length) setHistory((h) => [...h.slice(-49), { at: Date.now(), wpm: score.wpm, accuracy: score.accuracy, secs: Number(secs) }]);
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const onType = (v: string) => {
    if (done) return;
    if (start === null && v) { const t = Date.now(); setStart(t); setNow(t); }
    setTyped(v.slice(0, target.length));
    if (v.length >= target.length) { setNow(Date.now()); setDone(true); }
  };
  const best = history.reduce((b, r) => Math.max(b, r.wpm), 0);
  // Show a window of text around the cursor.
  const from = Math.max(0, target.lastIndexOf(" ", Math.max(0, typed.length - 60)) + 1);
  const view = target.slice(from, from + 260);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        {practice
          ? <Segmented label="Drill" value={drill} onChange={setDrill} options={[...Object.keys(DRILLS), "Common words"].map((d) => ({ value: d, label: d }))} />
          : <Segmented label="Duration" value={secs} onChange={setSecs} options={[{ value: "30", label: "30 s" }, { value: "60", label: "60 s" }, { value: "120", label: "2 min" }]} />}
        <Button variant="outline" onClick={reset}><RotateCcw /> Restart</Button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={practice ? "Elapsed" : "Time left"} value={practice ? `${Math.floor(elapsed / 1000)}s` : `${Math.ceil((limit - elapsed) / 1000)}s`} />
        <Stat label="WPM" value={start ? score.wpm : "—"} hint={start ? `${score.rawWpm} raw` : undefined} />
        <Stat label="Accuracy" value={start ? `${score.accuracy}%` : "—"} />
        <Stat label="Errors" value={score.errors} />
      </div>
      <div className="relative cursor-text rounded-lg border border-border bg-surface p-5 font-mono text-lg leading-relaxed" onClick={() => inputRef.current?.focus()}>
        <p aria-hidden className="break-words">
          {Array.from(view, (ch, k) => {
            const i = from + k;
            const st = i < typed.length ? (typed[i] === ch ? "ok" : "bad") : i === typed.length ? "cur" : "todo";
            return <span key={i} className={cn(st === "ok" && "text-fg", st === "bad" && "rounded-sm bg-danger-soft text-danger", st === "cur" && "border-l-2 border-accent", st === "todo" && "text-fg-subtle")}>{ch}</span>;
          })}
        </p>
        <textarea ref={inputRef} value={typed} onChange={(e) => onType(e.target.value)} onPaste={(e) => e.preventDefault()} autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} className="absolute inset-0 resize-none opacity-0" aria-label="Type the text shown" disabled={done} />
      </div>
      {!start && !done && <p className="text-sm text-fg-muted">Start typing to begin. Pasting is disabled.</p>}
      {done && (
        <div className="rounded-lg border border-accent bg-accent-soft p-4 text-accent-soft-fg">
          <p className="text-lg font-semibold">{score.wpm} WPM at {score.accuracy}% accuracy</p>
          <p className="text-sm">{score.correct} correct characters, {score.errors} errors.{!practice && best ? ` Your best: ${Math.max(best, score.wpm)} WPM.` : ""}</p>
        </div>
      )}
      {!practice && history.length > 1 && <p className="text-xs text-fg-muted">Last {Math.min(10, history.length)} results: {history.slice(-10).map((h) => h.wpm).join(", ")} WPM (saved in this browser).</p>}
    </div>
  );
}
