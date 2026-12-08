"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Input, Label, Segmented, Checkbox } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { BigResult, fmt } from "@/components/tools/calc-bits";
import type { EngineProps } from "./types";

const toMin = (t: string) => { const m = t.match(/^(\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : NaN; };
const hm = (min: number) => { const s = min < 0 ? "−" : ""; const a = Math.abs(Math.round(min)); return `${s}${Math.floor(a / 60)} h ${String(a % 60).padStart(2, "0")} min`; };
/** Parses "1:30", "1h 30m", "90m", "1.5h", "45" (minutes). */
export function parseDuration(s: string): number {
  const t = s.trim().toLowerCase();
  if (!t) return NaN;
  const m = t.match(/^(-?)(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (m) return (m[1] ? -1 : 1) * (+m[2] * 60 + +m[3] + (m[4] ? +m[4] / 60 : 0));
  let total = 0, any = false;
  const re = /(-?\d+(?:\.\d+)?)\s*(h|hr|hrs|hours?|m|min|mins|minutes?|s|sec|secs|seconds?)?/g;
  let x;
  while ((x = re.exec(t))) { any = true; const v = parseFloat(x[1]); const u = x[2] ?? "m"; total += u.startsWith("h") ? v * 60 : u.startsWith("s") ? v / 60 : v; }
  return any ? total : NaN;
}

export default function TimeDurationEngine(_: EngineProps) {
  const [mode, setMode] = React.useState<"between" | "sum">("between");
  const [a, setA] = React.useState("09:30"); const [b, setB] = React.useState("18:15");
  const [brk, setBrk] = React.useState("45m");
  const [overnight, setOvernight] = React.useState(true);
  const [items, setItems] = React.useState<{ sign: 1 | -1; v: string }[]>([{ sign: 1, v: "2h 15m" }, { sign: 1, v: "1:50" }, { sign: -1, v: "30m" }]);
  let diff = toMin(b) - toMin(a);
  if (diff < 0 && overnight) diff += 1440;
  const net = diff - (parseDuration(brk) || 0);
  const sum = items.reduce((s, i) => s + i.sign * (parseDuration(i.v) || 0), 0);
  return (
    <div className="space-y-4">
      <Segmented label="Mode" value={mode} onChange={setMode} options={[{ value: "between", label: "Time between" }, { value: "sum", label: "Add & subtract durations" }]} />
      {mode === "between" ? (
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5"><Label htmlFor="td-a">Start</Label><Input id="td-a" type="time" value={a} onChange={(e) => setA(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="td-b">End</Label><Input id="td-b" type="time" value={b} onChange={(e) => setB(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="td-br">Break (optional)</Label><Input id="td-br" value={brk} onChange={(e) => setBrk(e.target.value)} placeholder="e.g. 30m" /></div>
          </div>
          <Checkbox label="If the end is earlier than the start, assume it's the next day" checked={overnight} onChange={setOvernight} />
          {Number.isFinite(net) && <BigResult label="Duration" value={hm(net)} sub={`${fmt(net / 60, 2)} decimal hours · ${fmt(net)} minutes`} />}
        </div>
      ) : (
        <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
          {items.map((it, i) => (
            <div key={i} className="flex gap-2">
              <Segmented size="sm" label="Sign" value={it.sign === 1 ? "+" : "-"} onChange={(v) => setItems((x) => x.map((y, j) => (j === i ? { ...y, sign: v === "+" ? 1 : -1 } : y)))} options={[{ value: "+", label: "+" }, { value: "-", label: "−" }]} />
              <Input aria-label={`Duration ${i + 1}`} value={it.v} onChange={(e) => setItems((x) => x.map((y, j) => (j === i ? { ...y, v: e.target.value } : y)))} className={Number.isNaN(parseDuration(it.v)) && it.v ? "border-danger" : ""} />
              <Button size="icon" variant="ghost" aria-label="Remove" onClick={() => setItems((x) => x.filter((_, j) => j !== i))}><Trash2 /></Button>
            </div>
          ))}
          <Button size="sm" variant="outline" onClick={() => setItems((x) => [...x, { sign: 1, v: "" }])}><Plus /> Add duration</Button>
          <BigResult label="Total" value={hm(sum)} sub={`${fmt(sum / 60, 2)} decimal hours`} />
          <p className="text-xs text-fg-muted">Formats: 1:30, 1h 30m, 90m, 1.5h, 45 (minutes), 2h 10m 30s.</p>
        </div>
      )}
    </div>
  );
}
