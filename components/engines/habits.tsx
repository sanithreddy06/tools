"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { LocalBackup, isArrayOf, uid } from "@/components/tools/local-data";
import { useLocalStore } from "@/hooks/use-local-store";
import { cn } from "@/lib/utils/cn";
import type { EngineProps } from "./types";

interface Habit { id: string; name: string; days: string[]; created: number }
const key = (d: Date) => d.toLocaleDateString("en-CA");
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** Current streak counts back from today (or yesterday, if today isn't done yet). */
export function streaks(days: string[], today = new Date()): { current: number; best: number } {
  const set = new Set(days);
  let d = set.has(key(today)) ? today : addDays(today, -1), current = 0;
  while (set.has(key(d))) { current++; d = addDays(d, -1); }
  const sorted = [...set].sort();
  let best = 0, run = 0, prev: string | null = null;
  for (const s of sorted) { run = prev && key(addDays(new Date(`${prev}T12:00:00`), 1)) === s ? run + 1 : 1; best = Math.max(best, run); prev = s; }
  return { current, best };
}

export default function HabitsEngine(_: EngineProps) {
  const [habits, setHabits] = useLocalStore<Habit[]>("habits", []);
  const [name, setName] = React.useState("");
  const [offset, setOffset] = React.useState(0);
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const end = addDays(today, offset * 7);
  const week = Array.from({ length: 7 }, (_, i) => addDays(end, i - 6));
  const toggle = (h: Habit, k: string) => setHabits(habits.map((x) => (x.id === h.id ? { ...x, days: x.days.includes(k) ? x.days.filter((d) => d !== k) : [...x.days, k] } : x)));
  return (
    <div className="space-y-4">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { setHabits([...habits, { id: uid(), name: name.trim(), days: [], created: Date.now() }]); setName(""); } }}>
        <Input className="max-w-sm" placeholder="New habit, e.g. Read 20 pages" value={name} onChange={(e) => setName(e.target.value)} aria-label="New habit" />
        <Button type="submit" variant="primary"><Plus /> Add</Button>
      </form>
      {habits.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-fg-muted">
                <th className="p-2 text-left"><div className="flex items-center gap-1"><Button size="icon-sm" variant="ghost" aria-label="Previous week" onClick={() => setOffset(offset - 1)}><ChevronLeft /></Button><Button size="icon-sm" variant="ghost" aria-label="Next week" disabled={offset >= 0} onClick={() => setOffset(offset + 1)}><ChevronRight /></Button></div></th>
                {week.map((d) => <th key={key(d)} className={cn("p-2 text-center font-medium", key(d) === key(today) && "text-accent")}>{d.toLocaleDateString(undefined, { weekday: "short" })}<br />{d.getDate()}</th>)}
                <th className="p-2 text-center">Streak</th><th className="p-2 text-center">Best</th><th />
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => {
                const s = streaks(h.days, today);
                return (
                  <tr key={h.id} className="border-t border-border">
                    <td className="p-2 font-medium">{h.name}</td>
                    {week.map((d) => {
                      const k = key(d), on = h.days.includes(k), future = d > today;
                      return <td key={k} className="p-1 text-center"><button type="button" disabled={future} aria-pressed={on} aria-label={`${h.name} on ${d.toDateString()}`} onClick={() => toggle(h, k)} className={cn("size-8 rounded-md border transition-colors", on ? "border-accent bg-accent text-accent-fg" : "border-border hover:bg-surface-2", future && "opacity-30")}>{on ? "✓" : ""}</button></td>;
                    })}
                    <td className="p-2 text-center tabular-nums">{s.current > 0 ? `🔥 ${s.current}` : "0"}</td>
                    <td className="p-2 text-center tabular-nums text-fg-muted">{s.best}</td>
                    <td className="p-2"><Button size="icon-sm" variant="ghost" aria-label={`Delete ${h.name}`} onClick={() => setHabits(habits.filter((x) => x.id !== h.id))}><Trash2 /></Button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!habits.length && <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-fg-muted">Add a habit to start tracking. Tick each day you do it.</p>}
      <LocalBackup name="habits" data={habits} onImport={setHabits} validate={(d): d is Habit[] => isArrayOf(d, ["id", "name", "days"])} />
    </div>
  );
}
