"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Segmented } from "@/components/ui/field";
import { daysInMonth, isoWeek, todayYMD, type YMD } from "@/lib/processors/calc/dates";
import { useLocalStore } from "@/hooks/use-local-store";
import { cn } from "@/lib/utils/cn";
import type { EngineProps } from "./types";

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString("en-IN", { month: "long" }));

function Month({ y, m, mon, weeks, today, compact }: { y: number; m: number; mon: boolean; weeks: boolean; today: YMD | null; compact?: boolean }) {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const offset = mon ? (first + 6) % 7 : first;
  const n = daysInMonth(y, m);
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const heads = mon ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  return (
    <div className={cn("rounded-lg border border-border bg-surface", compact ? "p-2" : "p-4")}>
      <h3 className={cn("mb-2 font-semibold", compact ? "text-sm" : "text-lg")}>{MONTHS[m - 1]} {!compact && y}</h3>
      <table className={cn("w-full table-fixed text-center tabular-nums", compact ? "text-xs" : "text-sm")}>
        <thead><tr className="text-fg-muted">{weeks && <th className="w-8 font-normal">Wk</th>}{heads.map((d) => <th key={d} className="py-1 font-medium">{d}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const firstDay = r.find((x) => x) ?? 1;
            return (
              <tr key={i}>
                {weeks && <td className="text-[11px] text-fg-subtle">{isoWeek({ y, m, d: firstDay as number }).week}</td>}
                {r.map((d, j) => {
                  const isToday = d && today && today.y === y && today.m === m && today.d === d;
                  const weekend = mon ? j >= 5 : j === 0 || j === 6;
                  return <td key={j} className={cn(compact ? "py-0.5" : "py-2")}><span className={cn("inline-grid place-items-center rounded-full", compact ? "size-6" : "size-9", isToday && "bg-accent font-semibold text-accent-fg", !isToday && weekend && "text-fg-muted")}>{d ?? ""}</span></td>;
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function CalendarEngine(_: EngineProps) {
  const [today, setToday] = React.useState<YMD | null>(null);
  const [view, setView] = React.useState<"month" | "year">("month");
  const [cur, setCur] = React.useState({ y: 2026, m: 1 });
  const [mon, setMon] = useLocalStore("cal-monday", true);
  const [weeks, setWeeks] = useLocalStore("cal-weeks", true);
  React.useEffect(() => { const t = todayYMD(); setToday(t); setCur({ y: t.y, m: t.m }); }, []);
  const move = (d: number) => setCur(({ y, m }) => view === "year" ? { y: y + d, m } : { y: m + d > 12 ? y + 1 : m + d < 1 ? y - 1 : y, m: ((m + d + 11) % 12) + 1 });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Segmented label="View" value={view} onChange={setView} options={[{ value: "month", label: "Month" }, { value: "year", label: "Year" }]} />
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" aria-label="Previous" onClick={() => move(-1)}><ChevronLeft /></Button>
          <span className="min-w-36 text-center font-semibold">{view === "year" ? cur.y : `${MONTHS[cur.m - 1]} ${cur.y}`}</span>
          <Button size="icon" variant="outline" aria-label="Next" onClick={() => move(1)}><ChevronRight /></Button>
          {today && <Button size="sm" variant="ghost" onClick={() => setCur({ y: today.y, m: today.m })}>Today</Button>}
        </div>
        <Checkbox label="Week starts Monday" checked={mon} onChange={setMon} />
        <Checkbox label="ISO week numbers" checked={weeks} onChange={setWeeks} />
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => window.print()}><Printer /> Print</Button>
      </div>
      {view === "month" ? <div className="mx-auto max-w-xl"><Month y={cur.y} m={cur.m} mon={mon} weeks={weeks} today={today} /></div> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{MONTHS.map((_, i) => <Month key={i} y={cur.y} m={i + 1} mon={mon} weeks={weeks} today={today} compact />)}</div>
      )}
    </div>
  );
}
