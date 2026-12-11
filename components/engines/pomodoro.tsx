"use client";
import * as React from "react";
import { useDerivedState } from "@/hooks/use-derived-state";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { Stat } from "@/components/ui/panel";
import { useLocalStore } from "@/hooks/use-local-store";
import { beep } from "@/lib/audio/beep";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils/cn";
import { cfg, type EngineProps } from "./types";

type Phase = "work" | "short" | "long";
interface Prefs { work: number; short: number; long: number; every: number; autoStart: boolean; sound: boolean; notify: boolean }
interface LogEntry { at: number; minutes: number; label?: string }
const LABEL: Record<Phase, string> = { work: "Focus", short: "Short break", long: "Long break" };
const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
const dayKey = (t: number) => new Date(t).toLocaleDateString("en-CA");

export default function PomodoroEngine({ tool }: EngineProps) {
  const focusOnly = cfg(tool, "mode", "pomodoro") === "focus";
  const [prefs, setPrefs] = useLocalStore<Prefs>("pomodoro-prefs", { work: 25, short: 5, long: 15, every: 4, autoStart: false, sound: true, notify: false });
  const [log, setLog] = useLocalStore<LogEntry[]>("focus-log", []);
  const [focusMin, setFocusMin] = React.useState("50");
  const [intention, setIntention] = React.useState("");
  const [phase, setPhase] = React.useState<Phase>("work");
  const [count, setCount] = React.useState(0); // completed work sessions this cycle
  const [endAt, setEndAt] = React.useState<number | null>(null);
  const minutes = focusOnly ? Math.max(1, Math.min(600, Number(focusMin) || 50)) : prefs[phase];
  // A paused countdown resets when its length changes (new phase or new setting).
  const [remaining, setRemaining] = useDerivedState(minutes, (m) => m * 60000);
  const running = endAt !== null;
  const now = useNow(250);
  const left = running ? Math.max(0, endAt - now) : remaining;

  const reset = React.useCallback((p: Phase = phase) => { setEndAt(null); setRemaining((focusOnly ? minutes : prefs[p]) * 60000); }, [phase, focusOnly, minutes, prefs, setRemaining]);

  const finish = React.useCallback(() => {
    setEndAt(null);
    if (prefs.sound) beep(phase === "work" ? 3 : 2, phase === "work" ? 880 : 660);
    if (prefs.notify && typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(phase === "work" ? "Focus session done" : "Break over", { body: phase === "work" ? "Time for a break." : "Ready to focus?" });
    if (phase === "work") setLog((l) => [...l.filter((e) => Date.now() - e.at < 90 * 86400000), { at: Date.now(), minutes, label: intention || undefined }]);
    if (focusOnly) { setRemaining(minutes * 60000); return; }
    const done = phase === "work" ? count + 1 : count;
    const next: Phase = phase === "work" ? (done % prefs.every === 0 ? "long" : "short") : "work";
    setCount(done);
    setPhase(next);
    const ms = prefs[next] * 60000;
    if (prefs.autoStart) setEndAt(Date.now() + ms); else setRemaining(ms);
  }, [prefs, phase, count, focusOnly, minutes, intention, setLog, setRemaining]);

  React.useEffect(() => {
    if (!running) return;
    const id = setInterval(() => { if (Date.now() >= endAt!) finish(); }, 250);
    return () => clearInterval(id);
  }, [running, endAt, finish]);
  React.useEffect(() => {
    const base = document.title.replace(/^\d\d:\d\d · [^·]+ · /, "");
    document.title = running ? `${mmss(left)} · ${focusOnly ? "Focus" : LABEL[phase]} · ${base}` : base;
    return () => { document.title = base; };
  });

  const start = () => setEndAt(Date.now() + remaining);
  const pause = () => { setRemaining(Math.max(0, endAt! - Date.now())); setEndAt(null); };
  const total = minutes * 60000;
  const pct = Math.min(1, Math.max(0, 1 - left / total));
  const todayLog = log.filter((e) => dayKey(e.at) === dayKey(now));
  const todayMin = todayLog.reduce((s, e) => s + e.minutes, 0);
  const R = 88, C = 2 * Math.PI * R;
  return (
    <div className="space-y-6">
      {!focusOnly && (
        <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label="Phase">
          {(["work", "short", "long"] as Phase[]).map((p) => <Button key={p} role="tab" aria-selected={phase === p} size="sm" variant={phase === p ? "secondary" : "ghost"} onClick={() => { setPhase(p); reset(p); }}>{LABEL[p]}</Button>)}
        </div>
      )}
      {focusOnly && <Field label="What are you focusing on?"><Input value={intention} onChange={(e) => setIntention(e.target.value)} placeholder="Write the report introduction" disabled={running} /></Field>}
      <div className="relative mx-auto grid size-56 place-items-center">
        <svg viewBox="0 0 200 200" className="absolute inset-0 -rotate-90" aria-hidden><circle cx="100" cy="100" r={R} fill="none" stroke="var(--surface-3)" strokeWidth="8" /><circle cx="100" cy="100" r={R} fill="none" stroke={phase === "work" ? "var(--accent)" : "var(--series-1)"} strokeWidth="8" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} className="transition-[stroke-dashoffset] duration-300" /></svg>
        <div className="text-center"><p className="font-mono text-5xl font-semibold tabular-nums" role="timer" aria-live="off">{mmss(left)}</p><p className="mt-1 text-sm text-fg-muted">{focusOnly ? (intention || "Focus") : LABEL[phase]}{!focusOnly && ` · ${(count % prefs.every) + (phase === "work" ? 1 : 0)}/${prefs.every}`}</p></div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {running ? <Button variant="primary" size="lg" onClick={pause}><Pause /> Pause</Button> : <Button variant="primary" size="lg" onClick={start}><Play /> {remaining < total ? "Resume" : "Start"}</Button>}
        <Button variant="outline" size="lg" onClick={() => reset()} aria-label="Reset"><RotateCcw /></Button>
        {!focusOnly && <Button variant="outline" size="lg" onClick={finish} aria-label="Skip to next phase"><SkipForward /></Button>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Sessions today" value={todayLog.length} /><Stat label="Focused today" value={`${Math.floor(todayMin / 60)}h ${todayMin % 60}m`} />
        <Stat label="Last 7 days" value={`${Math.round(log.filter((e) => now - e.at < 7 * 86400000).reduce((s, e) => s + e.minutes, 0) / 6) / 10}h`} />
      </div>
      <details className="rounded-lg border border-border bg-surface p-4">
        <summary className="cursor-pointer text-sm font-medium">Settings</summary>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          {focusOnly ? <Field label="Session length (minutes)"><Input inputMode="numeric" value={focusMin} onChange={(e) => setFocusMin(e.target.value)} disabled={running} /></Field> : (["work", "short", "long", "every"] as const).map((k) => (
            <Field key={k} label={k === "every" ? "Long break every" : `${LABEL[k as Phase]} (min)`}><Input inputMode="numeric" value={prefs[k]} disabled={running} onChange={(e) => setPrefs({ ...prefs, [k]: Math.max(1, Math.min(k === "every" ? 12 : 240, Number(e.target.value) || 1)) })} /></Field>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-4">
          {!focusOnly && <Checkbox label="Start the next phase automatically" checked={prefs.autoStart} onChange={(v) => setPrefs({ ...prefs, autoStart: v })} />}
          <Checkbox label="Sound" checked={prefs.sound} onChange={(v) => setPrefs({ ...prefs, sound: v })} />
          <Checkbox label="Desktop notification" checked={prefs.notify} onChange={async (v) => { if (v && typeof Notification !== "undefined" && Notification.permission !== "granted") { const p = await Notification.requestPermission(); if (p !== "granted") return; } setPrefs({ ...prefs, notify: v }); }} />
        </div>
      </details>
      {todayLog.length > 0 && <ul className="space-y-1 text-sm">{todayLog.slice().reverse().map((e, i) => <li key={i} className={cn("flex justify-between rounded-md bg-surface-2 px-3 py-1.5")}><span>{e.label ?? "Focus session"}</span><span className="text-fg-muted">{e.minutes} min · {new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></li>)}</ul>}
      <p className="text-xs text-fg-muted">The timer uses the clock, so it stays accurate if the tab is in the background. Keep the tab open for the sound to play.</p>
    </div>
  );
}
