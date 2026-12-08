"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { LocalBackup } from "@/components/tools/local-data";
import { useLocalStore } from "@/hooks/use-local-store";
import { printHtml, escapeHtml } from "@/lib/files/print";
import { cn } from "@/lib/utils/cn";
import type { EngineProps } from "./types";

interface Day { slots: Record<string, string>; top: string[]; done: boolean[]; notes: string }
type Store = Record<string, Day>;
const empty = (): Day => ({ slots: {}, top: ["", "", ""], done: [false, false, false], notes: "" });
const key = (d: Date) => d.toLocaleDateString("en-CA");

export default function PlannerEngine(_: EngineProps) {
  const [store, setStore] = useLocalStore<Store>("planner", {});
  const [prefs, setPrefs] = useLocalStore<{ start: number; end: number; step: 30 | 60 }>("planner-prefs", { start: 7, end: 21, step: 60 });
  const [date, setDate] = React.useState(() => key(new Date()));
  const day = store[date] ?? empty();
  const set = (p: Partial<Day>) => setStore({ ...store, [date]: { ...day, ...p } });
  const d = new Date(`${date}T12:00:00`);
  const shift = (n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); setDate(key(x)); };
  const slots: string[] = [];
  for (let m = prefs.start * 60; m < prefs.end * 60; m += prefs.step) slots.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  const nowKey = (() => { const n = new Date(); if (key(n) !== date) return ""; const m = n.getHours() * 60 + n.getMinutes(); return slots.filter((s) => { const [h, mm] = s.split(":").map(Number); return h * 60 + mm <= m; }).pop() ?? ""; })();
  const print = () => printHtml(`<h1>${escapeHtml(d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</h1><h3>Top priorities</h3><ol>${day.top.filter(Boolean).map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ol><table><tbody>${slots.map((s) => `<tr><td style="width:70px">${s}</td><td>${escapeHtml(day.slots[s] ?? "")}</td></tr>`).join("")}</tbody></table><h3>Notes</h3><p style="white-space:pre-wrap">${escapeHtml(day.notes)}</p>`, { title: `Plan ${date}` });
  // Drop empty days older than a year so storage doesn't grow forever.
  React.useEffect(() => { const cutoff = key(new Date(Date.now() - 366 * 86400000)); const old = Object.keys(store).filter((k) => k < cutoff); if (old.length) { const s = { ...store }; old.forEach((k) => delete s[k]); setStore(s); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon-sm" variant="outline" aria-label="Previous day" onClick={() => shift(-1)}><ChevronLeft /></Button>
        <Input type="date" className="w-44" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Date" />
        <Button size="icon-sm" variant="outline" aria-label="Next day" onClick={() => shift(1)}><ChevronRight /></Button>
        <Button size="sm" variant="ghost" onClick={() => setDate(key(new Date()))}>Today</Button>
        <span className="text-sm font-medium">{d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</span>
        <span className="flex-1" />
        <Button size="sm" variant="outline" onClick={print}><Printer /> Print</Button>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          {slots.map((s) => (
            <div key={s} className={cn("flex items-center border-b border-border last:border-0", s === nowKey && "bg-accent-soft")}>
              <span className="w-16 shrink-0 px-3 font-mono text-xs text-fg-muted">{s}</span>
              <input className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none" value={day.slots[s] ?? ""} onChange={(e) => set({ slots: { ...day.slots, [s]: e.target.value } })} aria-label={`Plan for ${s}`} />
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-[13px] font-medium">Top 3 priorities</p>
            {day.top.map((t, i) => <div key={i} className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={day.done[i]} onChange={(e) => set({ done: day.done.map((x, j) => (j === i ? e.target.checked : x)) })} aria-label={`Priority ${i + 1} done`} /><Input value={t} onChange={(e) => set({ top: day.top.map((x, j) => (j === i ? e.target.value : x)) })} placeholder={`Priority ${i + 1}`} className={cn(day.done[i] && "line-through text-fg-muted")} /></div>)}
          </div>
          <Field label="Notes"><Textarea rows={8} value={day.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Start"><Select value={prefs.start} onChange={(e) => setPrefs({ ...prefs, start: +e.target.value })}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{h}:00</option>)}</Select></Field>
            <Field label="End"><Select value={prefs.end} onChange={(e) => setPrefs({ ...prefs, end: +e.target.value })}>{Array.from({ length: 24 }, (_, h) => h + 1).filter((h) => h > prefs.start).map((h) => <option key={h} value={h}>{h}:00</option>)}</Select></Field>
            <Field label="Slots"><Select value={prefs.step} onChange={(e) => setPrefs({ ...prefs, step: +e.target.value as 30 | 60 })}><option value={60}>1 hour</option><option value={30}>30 min</option></Select></Field>
          </div>
        </div>
      </div>
      <LocalBackup name="planner" data={store} onImport={setStore} validate={(x): x is Store => !!x && typeof x === "object" && !Array.isArray(x)} />
    </div>
  );
}
