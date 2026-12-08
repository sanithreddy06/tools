"use client";
import * as React from "react";
import { Flag, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/tools/common";
import type { EngineProps } from "./types";

export const clock = (ms: number, cs = true) => {
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000), c = Math.floor((ms % 1000) / 10);
  return `${h ? `${h}:` : ""}${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${cs ? `.${String(c).padStart(2, "0")}` : ""}`;
};

export default function StopwatchEngine(_: EngineProps) {
  const [start, setStart] = React.useState<number | null>(null);
  const [acc, setAcc] = React.useState(0);
  const [laps, setLaps] = React.useState<number[]>([]);
  const [now, setNow] = React.useState(0);
  React.useEffect(() => {
    if (start === null) return;
    let raf = 0; const loop = () => { setNow(performance.now()); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [start]);
  const elapsed = acc + (start !== null ? Math.max(0, now - start) : 0);
  const toggle = () => { const t = performance.now(); if (start === null) { setStart(t); setNow(t); } else { setAcc(acc + (t - start)); setStart(null); } };
  const lap = () => { if (start !== null) { const t = acc + (performance.now() - start); setLaps((l) => [t, ...l]); } };
  const reset = () => { setStart(null); setAcc(0); setLaps([]); };
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest("input,textarea,select,button")) return; if (e.code === "Space") { e.preventDefault(); toggle(); } if (e.key === "l") lap(); if (e.key === "r") reset(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  const splits = laps.map((t, i) => t - (laps[i + 1] ?? 0));
  const best = splits.length > 1 ? Math.min(...splits) : -1, worst = splits.length > 1 ? Math.max(...splits) : -1;
  return (
    <div className="mx-auto max-w-xl space-y-5 text-center">
      <div className="font-mono text-6xl font-semibold tabular-nums tracking-tight sm:text-7xl" role="timer" aria-live="off">{clock(elapsed)}</div>
      <div className="flex justify-center gap-2">
        <Button size="lg" variant="primary" onClick={toggle} className="w-32">{start === null ? <><Play /> {acc ? "Resume" : "Start"}</> : <><Pause /> Pause</>}</Button>
        <Button size="lg" variant="outline" onClick={lap} disabled={start === null}><Flag /> Lap</Button>
        <Button size="lg" variant="ghost" onClick={reset} disabled={!acc && start === null}><RotateCcw /> Reset</Button>
      </div>
      <p className="text-xs text-fg-muted">Keyboard: Space start/pause · L lap · R reset</p>
      {laps.length > 0 && (
        <div className="rounded-lg border border-border bg-surface text-left">
          <div className="flex items-center justify-between border-b border-border px-3 py-2"><span className="text-[13px] font-semibold">Laps</span><CopyButton text={laps.map((t, i) => `Lap ${laps.length - i}\t${clock(splits[i])}\t${clock(t)}`).reverse().join("\n")} /></div>
          <ul className="max-h-80 divide-y divide-border overflow-auto font-mono text-sm tabular-nums">
            {laps.map((t, i) => (
              <li key={i} className="grid grid-cols-3 px-3 py-1.5">
                <span className="text-fg-muted">Lap {laps.length - i}</span>
                <span className={splits[i] === best ? "text-success" : splits[i] === worst ? "text-danger" : ""}>{clock(splits[i])}</span>
                <span className="text-right">{clock(t)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
