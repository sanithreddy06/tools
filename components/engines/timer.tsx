"use client";
import * as React from "react";
import { useNow } from "@/hooks/use-now";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { NumField, num } from "@/components/tools/calc-bits";
import { beep } from "@/lib/audio/beep";
import { clock } from "./stopwatch";
import type { EngineProps } from "./types";

const PRESETS = [[1, "1 min"], [3, "3 min"], [5, "5 min"], [10, "10 min"], [15, "15 min"], [30, "30 min"], [60, "1 hour"]] as const;

export default function TimerEngine(_: EngineProps) {
  const [h, setH] = React.useState("0"); const [m, setM] = React.useState("5"); const [s, setS] = React.useState("0");
  const total = ((num(h) || 0) * 3600 + (num(m) || 0) * 60 + (num(s) || 0)) * 1000;
  const [end, setEnd] = React.useState<number | null>(null);
  const [left, setLeft] = React.useState<number | null>(null);
  const [done, setDone] = React.useState(false);
  const [sound, setSound] = React.useState(true);
  const [, tick] = React.useState(0);
  React.useEffect(() => {
    if (end === null) return;
    const t = setInterval(() => {
      tick((x) => x + 1);
      if (Date.now() >= end) {
        setEnd(null); setLeft(0); setDone(true);
        if (sound) beep(4);
        if ("Notification" in window && Notification.permission === "granted") new Notification("Timer finished");
      }
    }, 200);
    return () => clearInterval(t);
  }, [end, sound]);
  const now = useNow(200, end !== null);
  const remaining = end !== null ? Math.max(0, end - now) : left ?? total;
  React.useEffect(() => { document.title = end !== null ? `${clock(remaining, false)} · Timer` : document.title.replace(/^.*· Timer$/, "Timer"); });
  const start = () => { setDone(false); setEnd(Date.now() + (left && left > 0 ? left : total)); };
  const pause = () => { setLeft(remaining); setEnd(null); };
  const reset = () => { setEnd(null); setLeft(null); setDone(false); };
  const progress = total ? 1 - remaining / (left !== null && end === null ? total : total) : 0;
  return (
    <div className="mx-auto max-w-xl space-y-5 text-center">
      <div className={`font-mono text-6xl font-semibold tabular-nums sm:text-7xl ${done ? "animate-pulse text-accent" : ""}`} role="timer">{clock(remaining, false)}</div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full bg-accent transition-[width]" style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }} /></div>
      {done && <p className="font-medium text-accent" role="alert">Time&apos;s up!</p>}
      {end === null && left === null && (
        <>
          <div className="mx-auto grid max-w-xs grid-cols-3 gap-2 text-left"><NumField label="Hours" value={h} onChange={setH} /><NumField label="Minutes" value={m} onChange={setM} /><NumField label="Seconds" value={s} onChange={setS} /></div>
          <div className="flex flex-wrap justify-center gap-1.5">{PRESETS.map(([v, l]) => <Button key={v} size="sm" variant="outline" onClick={() => { setH(String(Math.floor(v / 60))); setM(String(v % 60)); setS("0"); }}>{l}</Button>)}</div>
        </>
      )}
      <div className="flex justify-center gap-2">
        {end === null ? <Button size="lg" variant="primary" onClick={start} disabled={!total && !left}><Play /> {left ? "Resume" : "Start"}</Button> : <Button size="lg" variant="primary" onClick={pause}><Pause /> Pause</Button>}
        <Button size="lg" variant="ghost" onClick={reset}><RotateCcw /> Reset</Button>
      </div>
      <div className="flex flex-wrap justify-center gap-4">
        <Checkbox label="Play a sound" checked={sound} onChange={setSound} />
        {typeof window !== "undefined" && "Notification" in window && Notification.permission === "default" && (
          <Button size="sm" variant="ghost" onClick={() => Notification.requestPermission()}>Enable desktop notification</Button>
        )}
      </div>
      <p className="text-xs text-fg-muted">Keep this tab open. Browsers may slow timers in background tabs, but the end time is fixed so the countdown stays accurate.</p>
    </div>
  );
}
